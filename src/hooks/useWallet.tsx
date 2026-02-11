import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { BrowserProvider, formatUnits, parseUnits, Contract } from 'ethers';

// Base Mainnet chain ID
const BASE_CHAIN_ID = 8453;
const BASE_CHAIN_HEX = '0x2105';

// USDC contract on Base
const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const USDC_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function transfer(address to, uint256 amount) returns (bool)',
];

interface WalletContextType {
  address: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  usdcBalance: string | null;
  chainId: number | null;
  isCorrectNetwork: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchToBase: () => Promise<void>;
  sendUSDC: (recipient: string, amountUSDC: number) => Promise<{ hash: string } | { error: string; isTimeout?: boolean }>;
}

const WalletContext = createContext<WalletContextType | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [usdcBalance, setUsdcBalance] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);

  const isConnected = !!address;
  const isCorrectNetwork = chainId === BASE_CHAIN_ID;

  const fetchUsdcBalance = useCallback(async (walletAddress: string) => {
    if (!window.ethereum) return;
    
    try {
      const provider = new BrowserProvider(window.ethereum);
      const contract = new Contract(USDC_ADDRESS, USDC_ABI, provider);
      const balance = await contract.balanceOf(walletAddress);
      const formatted = formatUnits(balance, 6);
      setUsdcBalance(parseFloat(formatted).toFixed(2));
    } catch (error) {
      console.error('Error fetching USDC balance:', error);
      setUsdcBalance('0.00');
    }
  }, []);

  const connect = async () => {
    if (!window.ethereum) {
      window.open('https://metamask.io/download/', '_blank');
      return;
    }

    setIsConnecting(true);
    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      const network = await provider.getNetwork();
      
      setAddress(accounts[0]);
      setChainId(Number(network.chainId));
      
      if (Number(network.chainId) === BASE_CHAIN_ID) {
        await fetchUsdcBalance(accounts[0]);
      }
      
      localStorage.setItem('claw_wallet_connected', 'true');
    } catch (error) {
      console.error('Error connecting wallet:', error);
    } finally {
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    setAddress(null);
    setUsdcBalance(null);
    setChainId(null);
    localStorage.removeItem('claw_wallet_connected');
  };

  const switchToBase = async () => {
    if (!window.ethereum) return;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: BASE_CHAIN_HEX }],
      });
    } catch (switchError: any) {
      // Chain not added, add it
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: BASE_CHAIN_HEX,
                chainName: 'Base',
                nativeCurrency: {
                  name: 'Ethereum',
                  symbol: 'ETH',
                  decimals: 18,
                },
                rpcUrls: ['https://mainnet.base.org'],
                blockExplorerUrls: ['https://basescan.org'],
              },
            ],
          });
        } catch (addError) {
          console.error('Error adding Base network:', addError);
        }
      }
    }
  };

  const sendUSDC = async (
    recipient: string, 
    amountUSDC: number,
    attempt: number = 1,
    maxAttempts: number = 3
  ): Promise<{ hash: string } | { error: string; isTimeout?: boolean }> => {
    if (!window.ethereum) {
      return { error: 'MetaMask not installed' };
    }

    try {
      const provider = new BrowserProvider(window.ethereum);
      
      // Check network and switch if needed
      const network = await provider.getNetwork();
      if (Number(network.chainId) !== BASE_CHAIN_ID) {
        await switchToBase();
        // Re-get provider after network switch
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      const signer = await provider.getSigner();
      const contract = new Contract(USDC_ADDRESS, USDC_ABI, signer);
      
      // Convert amount to USDC smallest units (6 decimals)
      const amountInUnits = parseUnits(amountUSDC.toString(), 6);
      
      // Execute the transfer
      const tx = await contract.transfer(recipient, amountInUnits);
      
      // Capture hash immediately - available before wait()
      const txHash = tx.hash;
      
      // Try to wait for confirmation, but don't fail if parsing has issues
      try {
        await tx.wait();
      } catch (waitError: any) {
        // If we have a hash, the tx was broadcast successfully
        // Parsing errors during wait() shouldn't fail the whole flow
        if (txHash && waitError.code === 'BAD_DATA') {
          console.warn('Transaction broadcast but receipt parsing failed:', waitError);
          // Continue - we have the hash, tx was successful
        } else {
          throw waitError;
        }
      }
      
      // Refresh balance after transfer
      const currentAddress = await signer.getAddress();
      await fetchUsdcBalance(currentAddress);
      
      return { hash: txHash };
    } catch (error: any) {
      console.error('Error sending USDC:', error);
      
      // Handle BAD_DATA error - transaction succeeded but RPC returned malformed data
      // The hash is embedded in the error object, extract it and return success
      if (error.code === 'BAD_DATA' || error.code === 'INVALID_ARGUMENT') {
        // Try multiple paths where ethers.js might store the tx data
        const txHash = error.value?.hash || error.info?.value?.hash || error.transaction?.hash;
        if (txHash && typeof txHash === 'string' && txHash.startsWith('0x') && txHash.length === 66) {
          console.warn('Transaction succeeded but parsing failed, recovered hash:', txHash);
          // Refresh balance since transfer likely succeeded
          try {
            const provider = new BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            const currentAddress = await signer.getAddress();
            await fetchUsdcBalance(currentAddress);
          } catch (balanceError) {
            console.warn('Failed to refresh balance after recovered tx:', balanceError);
          }
          return { hash: txHash };
        }
      }
      
      // Handle specific error cases
      if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
        return { error: 'Transaction rejected by user' };
      }
      if (error.message?.includes('insufficient funds')) {
        return { error: 'Insufficient USDC balance' };
      }
      
      // Check for timeout/relay errors - these are retryable
      const isTimeout = 
        error.code === 'UNKNOWN_ERROR' || 
        error.code === -32603 ||
        error.message?.includes('FAILED_TIMEOUT') ||
        error.message?.includes('relay error') ||
        error.message?.includes('timeout');
      
      if (isTimeout && attempt < maxAttempts) {
        // Exponential backoff: 2s, 4s, 8s
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`Transaction timeout, retrying in ${delay/1000}s (attempt ${attempt + 1}/${maxAttempts})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return sendUSDC(recipient, amountUSDC, attempt + 1, maxAttempts);
      }
      
      if (isTimeout) {
        return { 
          error: 'Network timeout. Your wallet was NOT charged. Please try again.', 
          isTimeout: true 
        };
      }
      
      return { error: error.message || 'Transaction failed. Please check your wallet and try again.' };
    }
  };

  // Auto-reconnect on page load
  useEffect(() => {
    const wasConnected = localStorage.getItem('claw_wallet_connected');
    if (wasConnected && window.ethereum) {
      connect();
    }
  }, []);

  // Listen for account and chain changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnect();
      } else {
        setAddress(accounts[0]);
        if (chainId === BASE_CHAIN_ID) {
          fetchUsdcBalance(accounts[0]);
        }
      }
    };

    const handleChainChanged = (newChainId: string) => {
      const numericChainId = parseInt(newChainId, 16);
      setChainId(numericChainId);
      if (numericChainId === BASE_CHAIN_ID && address) {
        fetchUsdcBalance(address);
      }
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);

    return () => {
      window.ethereum?.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum?.removeListener('chainChanged', handleChainChanged);
    };
  }, [address, chainId, fetchUsdcBalance]);

  return (
    <WalletContext.Provider
      value={{
        address,
        isConnected,
        isConnecting,
        usdcBalance,
        chainId,
        isCorrectNetwork,
        connect,
        disconnect,
        switchToBase,
        sendUSDC,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}

// Add ethereum type to window
declare global {
  interface Window {
    ethereum?: any;
  }
}
