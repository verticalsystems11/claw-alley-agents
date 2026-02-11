
# Fix: "Transaction is not a USDC transfer" Verification Error

## Problem Summary

The transaction succeeded on-chain (MetaMask shows "Sent USDC - Confirmed"), but the backend verification rejects it with "Transaction is not a USDC transfer".

**Root Cause**: The verification function checks `result.to` from the transaction receipt against the USDC contract address, but this check can fail due to:
1. **Timing issue**: The transaction receipt may not be fully indexed immediately after broadcast
2. **Format mismatch**: The `to` field may be null or differently formatted in some RPC responses
3. **Missing retry logic**: The backend doesn't retry if the receipt isn't available yet

---

## Solution

1. **Add retry logic** for transaction verification - poll the RPC a few times if the receipt is pending
2. **Add debug logging** to see exactly what the RPC returns for `result.to`
3. **Make the USDC check more robust** by also validating via the Transfer event logs (which already happens but is a secondary check)

---

## File Changes

| File | Change |
|------|--------|
| `supabase/functions/claw-api/index.ts` | Add retry logic, debug logging, and robust verification |

---

## Technical Implementation

### 1. Add Retry Logic with Polling

When the transaction receipt is not immediately available (the transaction was just broadcast), retry the RPC call with exponential backoff:

```text
async function verifyPaymentOnChain(txHash, expectedRecipient, expectedAmountUsdc) {
  const MAX_RETRIES = 5;
  const RETRY_DELAY_MS = 2000;
  
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    // Fetch receipt from RPC
    const result = await fetchReceipt(txHash);
    
    if (!result) {
      // Transaction pending - wait and retry
      console.log(`[Claw API] Attempt ${attempt + 1}: Receipt pending, retrying...`);
      await sleep(RETRY_DELAY_MS * (attempt + 1));
      continue;
    }
    
    // Receipt found - proceed with verification
    return verifyReceipt(result, expectedRecipient, expectedAmountUsdc);
  }
  
  return { valid: false, error: 'Transaction not confirmed after 10 seconds' };
}
```

### 2. Add Debug Logging for `result.to`

Before the comparison fails, log what we're actually comparing:

```typescript
// Before line 59, add:
console.log(`[Claw API] Receipt to: "${result.to}", expected: "${USDC_CONTRACT}"`);
```

This will help diagnose if it's a case issue, null value, or format mismatch.

### 3. Fallback to Event Log Verification

If `result.to` check fails, still try to find the USDC Transfer event in the logs. If a valid Transfer event exists with the correct recipient and amount, accept the transaction:

```text
Current flow:
  result.to !== USDC_CONTRACT → fail immediately

Improved flow:
  result.to !== USDC_CONTRACT → log warning
  Still check for Transfer event in logs
  If valid Transfer event found → verify recipient & amount → success
```

---

## Updated Verification Function

```text
async function verifyPaymentOnChain(txHash, expectedRecipient, expectedAmountUsdc) {
  const MAX_RETRIES = 5;
  
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const result = await fetchReceipt(txHash);
    
    if (!result) {
      // Wait and retry (receipt pending)
      await new Promise(r => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    
    // Check status
    if (result.status !== '0x1') {
      return { valid: false, error: 'Transaction failed on-chain' };
    }
    
    // Log for debugging
    console.log(`[Claw API] Receipt to: ${result.to}`);
    
    // Find USDC Transfer event (more reliable than result.to check)
    const transferLog = result.logs?.find(log =>
      log.topics?.[0]?.toLowerCase() === TRANSFER_TOPIC &&
      log.address?.toLowerCase() === USDC_CONTRACT
    );
    
    if (!transferLog) {
      return { valid: false, error: 'No USDC transfer found in transaction' };
    }
    
    // Verify recipient from event
    const toAddress = '0x' + transferLog.topics[2].slice(26).toLowerCase();
    if (toAddress !== expectedRecipient.toLowerCase()) {
      return { valid: false, error: 'Payment sent to wrong address' };
    }
    
    // Verify amount from event
    const amountWei = parseInt(transferLog.data, 16);
    const expectedWei = Math.floor(expectedAmountUsdc * 1_000_000);
    if (amountWei < expectedWei) {
      return { valid: false, error: 'Insufficient payment amount' };
    }
    
    return { valid: true, receipt: result };
  }
  
  return { valid: false, error: 'Transaction not confirmed yet' };
}
```

---

## Key Changes Summary

1. **Remove the `result.to !== USDC_CONTRACT` early-exit check** - this is too brittle
2. **Rely on Transfer event logs** for verification - these are more reliable
3. **Add retry logic** with 5 attempts, 2-second delays, for pending receipts
4. **Add debug logging** to help diagnose future issues

---

## Why This Fixes the Issue

The current code at line 59-60 does:
```typescript
if (result.to?.toLowerCase() !== USDC_CONTRACT) {
  return { valid: false, error: 'Transaction is not a USDC transfer' }
}
```

But `result.to` might be:
- Different case (unlikely since we lowercase both)
- `null` for some RPC responses
- Missing if the receipt is partially loaded

The Transfer event logs (which we check at line 64-68) are the **authoritative** way to verify ERC20 transfers. We should skip the `result.to` check entirely and rely on the event logs.

---

## Expected Behavior After Fix

```text
1. User completes MetaMask payment
2. Frontend sends tx hash to backend
3. Backend polls RPC for receipt (retry if pending)
4. Backend finds Transfer event in logs
5. Backend verifies recipient and amount from event
6. Transaction recorded in database
7. User sees success screen
```
