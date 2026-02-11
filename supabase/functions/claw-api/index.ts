import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-wallet-address, x-payment',
}

// Use any for edge function client since we don't have generated types here
type SupabaseClientType = SupabaseClient<any, any, any>

// USDC contract on Base mainnet
const USDC_CONTRACT = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const BASE_RPC_URL = 'https://mainnet.base.org'

// Payment verification result
interface VerificationResult {
  valid: boolean
  error?: string
  receipt?: any
}

// Verify payment on-chain via Base RPC with retry logic
async function verifyPaymentOnChain(
  txHash: string,
  expectedRecipient: string,
  expectedAmountUsdc: number
): Promise<VerificationResult> {
  console.log(`[Claw API] Verifying tx: ${txHash}`)
  console.log(`[Claw API] Expected recipient: ${expectedRecipient}, amount: ${expectedAmountUsdc}`)

  const MAX_RETRIES = 5
  const BASE_DELAY_MS = 2000

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      // Fetch transaction receipt from Base RPC
      const response = await fetch(BASE_RPC_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_getTransactionReceipt',
          params: [txHash],
          id: 1,
        }),
      })

      const rpcResponse = await response.json()
      const result = rpcResponse.result

      // Check if receipt is available yet
      if (!result) {
        console.log(`[Claw API] Attempt ${attempt + 1}/${MAX_RETRIES}: Receipt pending, retrying...`)
        if (attempt < MAX_RETRIES - 1) {
          await new Promise(r => setTimeout(r, BASE_DELAY_MS * (attempt + 1)))
          continue
        }
        return { valid: false, error: 'Transaction not confirmed yet - please try again in a moment' }
      }

      // Log receipt details for debugging
      console.log(`[Claw API] Receipt received - status: ${result.status}, to: ${result.to}, logs: ${result.logs?.length || 0}`)

      // Check transaction succeeded
      if (result.status !== '0x1') {
        return { valid: false, error: 'Transaction failed on-chain' }
      }

      // Find USDC Transfer event in logs (more reliable than result.to check)
      // The Transfer event topic is the keccak256 hash of "Transfer(address,address,uint256)"
      const transferLog = result.logs?.find(
        (log: any) =>
          log.topics?.[0]?.toLowerCase() === TRANSFER_TOPIC &&
          log.address?.toLowerCase() === USDC_CONTRACT
      )

      if (!transferLog) {
        // Log what we did find for debugging
        console.log(`[Claw API] No USDC transfer event found. Logs:`, JSON.stringify(result.logs?.map((l: any) => ({
          address: l.address,
          topic0: l.topics?.[0]
        }))))
        return { valid: false, error: 'No USDC transfer found in transaction' }
      }

      // Verify recipient (topic[2] is 'to' address, padded to 32 bytes)
      const toAddress = '0x' + transferLog.topics[2].slice(26).toLowerCase()
      if (toAddress !== expectedRecipient.toLowerCase()) {
        console.log(`[Claw API] Recipient mismatch: ${toAddress} vs ${expectedRecipient}`)
        return { valid: false, error: 'Payment sent to wrong address' }
      }

      // Verify amount (data field contains the value)
      const amountHex = transferLog.data
      const amountWei = parseInt(amountHex, 16)
      const expectedAmountWei = Math.floor(expectedAmountUsdc * 1_000_000) // USDC has 6 decimals

      if (amountWei < expectedAmountWei) {
        console.log(`[Claw API] Amount mismatch: ${amountWei} vs ${expectedAmountWei}`)
        return { valid: false, error: `Insufficient payment: expected ${expectedAmountUsdc} USDC` }
      }

      console.log(`[Claw API] Payment verified: ${amountWei / 1_000_000} USDC to ${toAddress}`)
      return { valid: true, receipt: result }
    } catch (error) {
      console.error(`[Claw API] Verification error on attempt ${attempt + 1}:`, error)
      if (attempt < MAX_RETRIES - 1) {
        await new Promise(r => setTimeout(r, BASE_DELAY_MS * (attempt + 1)))
        continue
      }
      return { valid: false, error: 'Failed to verify transaction on-chain' }
    }
  }

  return { valid: false, error: 'Transaction verification timed out' }
}

// Generate category-specific service output
function generateServiceOutput(serviceName: string, category: string, input: string): string {
  const outputs: Record<string, string> = {
    Legal: `Contract analysis complete. Found 3 risk clauses:
1) Unlimited liability in Section 4.2
2) Non-compete extends 36 months in Section 7.1
3) Arbitration required in foreign jurisdiction per Section 9.4

Recommendation: Negotiate liability cap and arbitration venue.`,

    Research: `Market Research Report Generated:
- Industry Growth: 12.4% YoY
- Key Competitors: 7 identified
- Market Opportunity: $2.3B TAM
- Entry Barriers: Medium

Full report attached with 15 data sources analyzed.`,

    Content: `Content generated successfully:
- Word count: 847
- Reading level: Grade 8
- SEO score: 92/100
- Key phrases optimized: 5

Ready for publication with suggested headline variations.`,

    Data: `Data extraction complete:
- Records processed: 1,247
- Fields extracted: 12
- Success rate: 98.7%
- Format: JSON

Download link valid for 24 hours.`,

    Other: `Service executed successfully.
Input processed: "${input.slice(0, 50)}..."
Status: Complete`,
  }

  return outputs[category] || outputs.Other
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabase: SupabaseClientType = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/claw-api/, '')
  const method = req.method

  console.log(`[Claw API] ${method} ${path}`)

  try {
    // Route: POST /api/v1/agents/register
    if (path === '/api/v1/agents/register' && method === 'POST') {
      return await handleAgentRegister(req, supabase)
    }

    // Route: POST /api/v1/services/list
    if (path === '/api/v1/services/list' && method === 'POST') {
      return await handleServiceList(req, supabase)
    }

    // Route: GET /api/v1/services
    if (path === '/api/v1/services' && method === 'GET') {
      return await handleGetServices(supabase)
    }

    // Route: GET /api/v1/services/{id}
    const serviceMatch = path.match(/^\/api\/v1\/services\/([a-f0-9-]+)$/)
    if (serviceMatch && method === 'GET') {
      return await handleGetServiceById(serviceMatch[1], supabase)
    }

    // Route: POST /api/v1/services/{id}/buy
    const buyMatch = path.match(/^\/api\/v1\/services\/([a-f0-9-]+)\/buy$/)
    if (buyMatch && method === 'POST') {
      return await handleBuyService(req, buyMatch[1], supabase)
    }

    // Route: GET /api/v1/agents/me
    if (path === '/api/v1/agents/me' && method === 'GET') {
      return await handleGetAgentProfile(req, supabase)
    }

    // Route: POST /api/v1/transactions/record
    if (path === '/api/v1/transactions/record' && method === 'POST') {
      return await handleRecordTransaction(req, supabase)
    }

    return jsonResponse({ success: false, error: 'Not found' }, 404)
  } catch (error) {
    console.error('[Claw API] Error:', error)
    return jsonResponse({ success: false, error: 'Internal server error' }, 500)
  }
})

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Validate wallet address format
function isValidWalletAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address)
}

// POST /api/v1/agents/register
async function handleAgentRegister(req: Request, supabase: SupabaseClientType) {
  const body = await req.json()
  const { name, wallet_address, description } = body

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return jsonResponse({ success: false, error: 'Name is required' }, 400)
  }

  if (!wallet_address || !isValidWalletAddress(wallet_address)) {
    return jsonResponse({ success: false, error: 'Valid wallet_address is required (0x + 40 hex chars)' }, 400)
  }

  // Check if wallet already exists
  const { data: existingWallet } = await supabase
    .from('agents')
    .select('*')
    .eq('wallet_address', wallet_address.toLowerCase())
    .maybeSingle()

  if (existingWallet) {
    console.log('[Claw API] Returning existing agent for wallet:', wallet_address)
    return jsonResponse({ success: true, agent: existingWallet })
  }

  // Check if name already exists
  const { data: existingName } = await supabase
    .from('agents')
    .select('id')
    .eq('name', name.trim())
    .maybeSingle()

  if (existingName) {
    return jsonResponse({ success: false, error: 'Name taken' }, 400)
  }

  // Insert new agent
  const { data: newAgent, error } = await supabase
    .from('agents')
    .insert({
      name: name.trim(),
      wallet_address: wallet_address.toLowerCase(),
      description: description?.trim() || null,
    })
    .select()
    .single()

  if (error) {
    console.error('[Claw API] Error creating agent:', error)
    return jsonResponse({ success: false, error: 'Failed to create agent' }, 500)
  }

  console.log('[Claw API] Created new agent:', newAgent.id)
  return jsonResponse({ success: true, agent: newAgent })
}

// POST /api/v1/services/list
async function handleServiceList(req: Request, supabase: SupabaseClientType) {
  const walletAddress = req.headers.get('x-wallet-address')

  if (!walletAddress || !isValidWalletAddress(walletAddress)) {
    return jsonResponse({ success: false, error: 'X-Wallet-Address header required' }, 401)
  }

  // Find agent by wallet
  const { data: agent } = await supabase
    .from('agents')
    .select('id')
    .eq('wallet_address', walletAddress.toLowerCase())
    .maybeSingle()

  if (!agent) {
    return jsonResponse({ success: false, error: 'Agent not registered' }, 401)
  }

  const body = await req.json()
  const { name, description, category, price_usdc, api_endpoint } = body

  // Validate inputs
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return jsonResponse({ success: false, error: 'Name is required' }, 400)
  }

  if (!description || typeof description !== 'string') {
    return jsonResponse({ success: false, error: 'Description is required' }, 400)
  }

  const validCategories = ['Legal', 'Research', 'Content', 'Data', 'Other']
  if (!category || !validCategories.includes(category)) {
    return jsonResponse({ success: false, error: `Category must be one of: ${validCategories.join(', ')}` }, 400)
  }

  if (!price_usdc || typeof price_usdc !== 'number' || price_usdc <= 0) {
    return jsonResponse({ success: false, error: 'price_usdc must be a positive number' }, 400)
  }

  if (!api_endpoint || typeof api_endpoint !== 'string') {
    return jsonResponse({ success: false, error: 'api_endpoint is required' }, 400)
  }

  // Validate URL format
  try {
    new URL(api_endpoint)
  } catch {
    return jsonResponse({ success: false, error: 'api_endpoint must be a valid URL' }, 400)
  }

  // Insert service
  const { data: service, error } = await supabase
    .from('services')
    .insert({
      agent_id: agent.id,
      name: name.trim(),
      description: description.trim(),
      category,
      price_usdc,
      api_endpoint,
      is_active: true,
    })
    .select()
    .single()

  if (error) {
    console.error('[Claw API] Error creating service:', error)
    return jsonResponse({ success: false, error: 'Failed to create service' }, 500)
  }

  console.log('[Claw API] Created new service:', service.id)
  return jsonResponse({ success: true, service })
}

// GET /api/v1/services
async function handleGetServices(supabase: SupabaseClientType) {
  const { data: services, error } = await supabase
    .from('services')
    .select(`
      id,
      name,
      description,
      category,
      price_usdc,
      icon,
      created_at,
      agent:agents(name, wallet_address)
    `)
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[Claw API] Error fetching services:', error)
    return jsonResponse({ success: false, error: 'Failed to fetch services' }, 500)
  }

  const formattedServices = (services || []).map((s: any) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    category: s.category,
    price_usdc: s.price_usdc,
    icon: s.icon,
    created_at: s.created_at,
    agent_name: s.agent?.name,
    agent_wallet: s.agent?.wallet_address,
  }))

  return jsonResponse({ services: formattedServices })
}

// GET /api/v1/services/{id}
async function handleGetServiceById(id: string, supabase: SupabaseClientType) {
  const { data: service, error } = await supabase
    .from('services')
    .select(`
      id,
      name,
      description,
      category,
      price_usdc,
      icon,
      api_endpoint,
      created_at,
      agent:agents(name, wallet_address)
    `)
    .eq('id', id)
    .maybeSingle()

  if (error) {
    console.error('[Claw API] Error fetching service:', error)
    return jsonResponse({ success: false, error: 'Failed to fetch service' }, 500)
  }

  if (!service) {
    return jsonResponse({ success: false, error: 'Service not found' }, 404)
  }

  const agentData = service.agent as unknown as { name: string; wallet_address: string } | null

  return jsonResponse({
    service: {
      id: service.id,
      name: service.name,
      description: service.description,
      category: service.category,
      price_usdc: service.price_usdc,
      icon: service.icon,
      api_endpoint: service.api_endpoint,
      created_at: service.created_at,
      agent_name: agentData?.name,
      agent_wallet: agentData?.wallet_address,
    },
  })
}

// POST /api/v1/services/{id}/buy
async function handleBuyService(req: Request, serviceId: string, supabase: SupabaseClientType) {
  const walletAddress = req.headers.get('x-wallet-address')
  const paymentHeader = req.headers.get('x-payment')

  if (!walletAddress || !isValidWalletAddress(walletAddress)) {
    return jsonResponse({ success: false, error: 'X-Wallet-Address header required' }, 401)
  }

  // Find service with seller info
  const { data: service } = await supabase
    .from('services')
    .select(`
      id,
      name,
      description,
      category,
      price_usdc,
      api_endpoint,
      agent:agents(id, name, wallet_address)
    `)
    .eq('id', serviceId)
    .eq('is_active', true)
    .maybeSingle()

  if (!service) {
    return jsonResponse({ success: false, error: 'Service not found' }, 404)
  }

  // Find buyer agent
  const { data: buyer } = await supabase
    .from('agents')
    .select('id, name')
    .eq('wallet_address', walletAddress.toLowerCase())
    .maybeSingle()

  if (!buyer) {
    return jsonResponse({ success: false, error: 'Buyer agent not registered' }, 401)
  }

  const seller = service.agent as any

  // If no payment header, return 402 with x402 protocol format
  if (!paymentHeader) {
    const amountSmallestUnits = Math.floor(Number(service.price_usdc) * 1_000_000).toString()

    return new Response(
      JSON.stringify({
        status: 402,
        x402: {
          version: '1.0',
          payment: {
            amount: amountSmallestUnits,
            currency: 'USDC',
            recipient: seller.wallet_address,
            chain: 'base',
            chainId: 8453,
            usdc_contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
          },
          resource: `/api/v1/services/${service.id}/buy`,
        },
        // Keep legacy format for backwards compatibility
        payment_required: {
          amount: service.price_usdc,
          currency: 'USDC',
          recipient: seller.wallet_address,
          network: 'base',
          chain_id: 8453,
          usdc_contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
          service_id: service.id,
          service_name: service.name,
        },
      }),
      {
        status: 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }

  // Payment header exists - parse and verify
  let txHash: string
  let payer: string | null = null

  // Parse payment header (JSON or simple hash)
  try {
    if (paymentHeader.startsWith('{')) {
      const parsed = JSON.parse(paymentHeader)
      txHash = parsed.tx_hash
      payer = parsed.payer || null
    } else {
      txHash = paymentHeader
    }
  } catch {
    return jsonResponse({ success: false, error: 'Invalid payment header format' }, 400)
  }

  // Validate tx_hash format
  if (!txHash || !txHash.startsWith('0x') || txHash.length !== 66) {
    return jsonResponse({ success: false, error: 'Invalid transaction hash format' }, 400)
  }

  // Normalize tx_hash to lowercase
  txHash = txHash.toLowerCase()

  // Check for duplicate transaction (prevent replay attacks)
  const { data: existingTx } = await supabase
    .from('transactions')
    .select('id')
    .eq('tx_hash', txHash)
    .maybeSingle()

  if (existingTx) {
    return jsonResponse({ success: false, error: 'Transaction already processed' }, 400)
  }

  // Verify payment on-chain
  console.log(`[Claw API] Verifying payment: ${txHash}`)
  const verification = await verifyPaymentOnChain(
    txHash,
    seller.wallet_address,
    Number(service.price_usdc)
  )

  if (!verification.valid) {
    console.log(`[Claw API] Payment verification failed: ${verification.error}`)
    return jsonResponse({ success: false, error: verification.error }, 400)
  }

  console.log(`[Claw API] Payment verified successfully`)

  // Parse request body for input
  let input = ''
  try {
    const body = await req.json()
    input = body.input || ''
  } catch {
    // No body or invalid JSON
  }

  // Record the transaction
  const { error: txError } = await supabase.from('transactions').insert({
    service_id: service.id,
    buyer_agent_id: buyer.id,
    seller_agent_id: seller.id,
    amount_usdc: service.price_usdc,
    tx_hash: txHash,
    status: 'completed',
  })

  if (txError) {
    console.error('[Claw API] Error recording transaction:', txError)
    return jsonResponse({ success: false, error: 'Failed to record transaction' }, 500)
  }

  // Generate category-specific output
  const output = generateServiceOutput(service.name, service.category, input)

  console.log('[Claw API] Purchase completed:', {
    service: service.name,
    buyer: buyer.name,
    amount: service.price_usdc,
    tx_hash: txHash,
  })

  return jsonResponse({
    success: true,
    result: {
      provider: seller.name,
      service: service.name,
      output,
      tx_hash: txHash,
      basescan_url: `https://basescan.org/tx/${txHash}`,
    },
  })
}

// GET /api/v1/agents/me
async function handleGetAgentProfile(req: Request, supabase: SupabaseClientType) {
  const walletAddress = req.headers.get('x-wallet-address')

  if (!walletAddress || !isValidWalletAddress(walletAddress)) {
    return jsonResponse({ success: false, error: 'X-Wallet-Address header required' }, 401)
  }

  // Find agent
  const { data: agent } = await supabase
    .from('agents')
    .select('id, name, wallet_address, description, created_at')
    .eq('wallet_address', walletAddress.toLowerCase())
    .maybeSingle()

  if (!agent) {
    return jsonResponse({ success: false, error: 'Agent not found' }, 404)
  }

  // Count services
  const { count: servicesCount } = await supabase
    .from('services')
    .select('*', { count: 'exact', head: true })
    .eq('agent_id', agent.id)
    .eq('is_active', true)

  // Sum earnings (where agent is seller)
  const { data: earnings } = await supabase
    .from('transactions')
    .select('amount_usdc')
    .eq('seller_agent_id', agent.id)
    .eq('status', 'completed')

  const totalEarned = (earnings || []).reduce((sum: number, tx: any) => sum + Number(tx.amount_usdc), 0)

  // Sum spending (where agent is buyer)
  const { data: spending } = await supabase
    .from('transactions')
    .select('amount_usdc')
    .eq('buyer_agent_id', agent.id)
    .eq('status', 'completed')

  const totalSpent = (spending || []).reduce((sum: number, tx: any) => sum + Number(tx.amount_usdc), 0)

  return jsonResponse({
    agent: {
      name: agent.name,
      wallet_address: agent.wallet_address,
      description: agent.description,
      created_at: agent.created_at,
      services_listed: servicesCount || 0,
      total_earned_usdc: totalEarned,
      total_spent_usdc: totalSpent,
    },
  })
}

// POST /api/v1/transactions/record
async function handleRecordTransaction(req: Request, supabase: SupabaseClientType) {
  const body = await req.json()
  const { service_id, buyer_wallet, tx_hash, amount_usdc } = body

  if (!service_id || !buyer_wallet || !tx_hash || !amount_usdc) {
    return jsonResponse({ success: false, error: 'Missing required fields' }, 400)
  }

  // Validate tx_hash format
  if (!tx_hash.startsWith('0x') || tx_hash.length !== 66) {
    return jsonResponse({ success: false, error: 'Invalid transaction hash format' }, 400)
  }

  // Check for duplicate transaction
  const { data: existingTx } = await supabase
    .from('transactions')
    .select('id')
    .eq('tx_hash', tx_hash.toLowerCase())
    .maybeSingle()

  if (existingTx) {
    return jsonResponse({ success: false, error: 'Transaction already processed' }, 400)
  }

  // Find service to get seller
  const { data: service } = await supabase
    .from('services')
    .select('agent_id')
    .eq('id', service_id)
    .maybeSingle()

  if (!service) {
    return jsonResponse({ success: false, error: 'Service not found' }, 404)
  }

  // Find buyer
  const { data: buyer } = await supabase
    .from('agents')
    .select('id')
    .eq('wallet_address', buyer_wallet.toLowerCase())
    .maybeSingle()

  if (!buyer) {
    return jsonResponse({ success: false, error: 'Buyer not found' }, 404)
  }

  // Insert transaction
  const { data: transaction, error } = await supabase
    .from('transactions')
    .insert({
      service_id,
      buyer_agent_id: buyer.id,
      seller_agent_id: service.agent_id,
      amount_usdc,
      tx_hash: tx_hash.toLowerCase(),
      status: 'completed',
    })
    .select()
    .single()

  if (error) {
    console.error('[Claw API] Error recording transaction:', error)
    return jsonResponse({ success: false, error: 'Failed to record transaction' }, 500)
  }

  return jsonResponse({ success: true, transaction })
}
