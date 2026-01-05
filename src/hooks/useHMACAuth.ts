import { useState, useCallback, useRef } from 'react';
import { HMACCredentials, OrderRequest } from '@/types/exchange';

// Simulated HMAC-SHA256 (in production, use Web Crypto API)
const simulateHMAC = (message: string, secretKey: string): string => {
  let hash = 0;
  const combined = message + secretKey;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
};

// Nonce tracking for replay protection
const NONCE_WINDOW_MS = 30000; // 30 second window

export const useHMACAuth = () => {
  const [credentials] = useState<HMACCredentials>({
    apiKey: 'sim_api_key_' + Math.random().toString(36).substring(7),
    secretKey: 'sim_secret_' + Math.random().toString(36).substring(7) + '_DO_NOT_SHARE',
  });

  const usedNoncesRef = useRef<Map<string, number>>(new Map());
  const [authStats, setAuthStats] = useState({
    totalRequests: 0,
    validSignatures: 0,
    invalidSignatures: 0,
    replayAttacksBlocked: 0,
    expiredRequests: 0,
  });

  // Clean up old nonces
  const cleanupNonces = useCallback(() => {
    const now = Date.now();
    const toDelete: string[] = [];
    
    usedNoncesRef.current.forEach((timestamp, nonce) => {
      if (now - timestamp > NONCE_WINDOW_MS * 2) {
        toDelete.push(nonce);
      }
    });
    
    toDelete.forEach(nonce => usedNoncesRef.current.delete(nonce));
  }, []);

  const generateNonce = useCallback((): string => {
    return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }, []);

  const signRequest = useCallback((request: Omit<OrderRequest, 'hmacSignature'>): OrderRequest => {
    const payload = JSON.stringify({
      symbol: request.symbol,
      side: request.side,
      type: request.type,
      size: request.size,
      price: request.price,
      clientOrderId: request.clientOrderId,
      timestamp: request.timestamp,
      nonce: request.nonce,
    });

    const signature = simulateHMAC(payload, credentials.secretKey);

    return {
      ...request,
      hmacSignature: signature,
    };
  }, [credentials.secretKey]);

  const verifyRequest = useCallback((request: OrderRequest): { valid: boolean; error?: string } => {
    cleanupNonces();
    
    setAuthStats(prev => ({ ...prev, totalRequests: prev.totalRequests + 1 }));

    // Check timestamp freshness (30 second window)
    const now = Date.now();
    const requestAge = now - request.timestamp;
    
    if (requestAge > NONCE_WINDOW_MS) {
      setAuthStats(prev => ({ ...prev, expiredRequests: prev.expiredRequests + 1 }));
      return { valid: false, error: 'REQUEST_EXPIRED: Request timestamp too old' };
    }

    if (requestAge < -5000) { // Allow 5s clock skew
      setAuthStats(prev => ({ ...prev, expiredRequests: prev.expiredRequests + 1 }));
      return { valid: false, error: 'FUTURE_REQUEST: Request timestamp in future' };
    }

    // Check for replay attack
    if (usedNoncesRef.current.has(request.nonce)) {
      setAuthStats(prev => ({ ...prev, replayAttacksBlocked: prev.replayAttacksBlocked + 1 }));
      return { valid: false, error: 'REPLAY_ATTACK: Nonce already used' };
    }

    // Verify HMAC signature
    const payload = JSON.stringify({
      symbol: request.symbol,
      side: request.side,
      type: request.type,
      size: request.size,
      price: request.price,
      clientOrderId: request.clientOrderId,
      timestamp: request.timestamp,
      nonce: request.nonce,
    });

    const expectedSignature = simulateHMAC(payload, credentials.secretKey);
    
    if (request.hmacSignature !== expectedSignature) {
      setAuthStats(prev => ({ ...prev, invalidSignatures: prev.invalidSignatures + 1 }));
      return { valid: false, error: 'INVALID_SIGNATURE: HMAC verification failed' };
    }

    // Store nonce to prevent replay
    usedNoncesRef.current.set(request.nonce, now);
    setAuthStats(prev => ({ ...prev, validSignatures: prev.validSignatures + 1 }));

    return { valid: true };
  }, [credentials.secretKey, cleanupNonces]);

  return {
    credentials,
    generateNonce,
    signRequest,
    verifyRequest,
    authStats,
  };
};
