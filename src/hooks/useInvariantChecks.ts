import { useCallback } from 'react';
import { Balance, Position, InvariantCheckResult } from '@/types/exchange';

export const useInvariantChecks = () => {
  
  // Check that no balance is negative
  const checkNonNegativeBalances = useCallback((balances: Balance[]): InvariantCheckResult => {
    for (const balance of balances) {
      if (balance.available < 0 || balance.locked < 0 || balance.total < 0) {
        return {
          name: 'non_negative_balances',
          passed: false,
          message: `Negative balance detected for ${balance.asset}: available=${balance.available}, locked=${balance.locked}`,
          timestamp: Date.now(),
        };
      }
    }
    return {
      name: 'non_negative_balances',
      passed: true,
      message: 'All balances are non-negative',
      timestamp: Date.now(),
    };
  }, []);

  // Check that total = available + locked
  const checkBalanceConsistency = useCallback((balances: Balance[]): InvariantCheckResult => {
    for (const balance of balances) {
      const calculatedTotal = balance.available + balance.locked;
      if (Math.abs(calculatedTotal - balance.total) > 0.00001) {
        return {
          name: 'balance_consistency',
          passed: false,
          message: `Balance inconsistency for ${balance.asset}: available(${balance.available}) + locked(${balance.locked}) != total(${balance.total})`,
          timestamp: Date.now(),
        };
      }
    }
    return {
      name: 'balance_consistency',
      passed: true,
      message: 'All balance totals are consistent',
      timestamp: Date.now(),
    };
  }, []);

  // Check that position quantities are positive
  const checkPositivePositions = useCallback((positions: Position[]): InvariantCheckResult => {
    for (const position of positions) {
      if (position.quantity <= 0) {
        return {
          name: 'positive_positions',
          passed: false,
          message: `Zero or negative position for ${position.symbol}: quantity=${position.quantity}`,
          timestamp: Date.now(),
        };
      }
    }
    return {
      name: 'positive_positions',
      passed: true,
      message: 'All position quantities are positive',
      timestamp: Date.now(),
    };
  }, []);

  // Check order book integrity (asks > bids at top of book)
  const checkOrderBookIntegrity = useCallback((bestBid: number, bestAsk: number): InvariantCheckResult => {
    if (bestBid > 0 && bestAsk > 0 && bestBid >= bestAsk) {
      return {
        name: 'orderbook_integrity',
        passed: false,
        message: `Crossed orderbook: bestBid(${bestBid}) >= bestAsk(${bestAsk})`,
        timestamp: Date.now(),
      };
    }
    return {
      name: 'orderbook_integrity',
      passed: true,
      message: 'Order book is properly uncrossed',
      timestamp: Date.now(),
    };
  }, []);

  // Check PnL calculation consistency
  const checkPnLConsistency = useCallback((positions: Position[]): InvariantCheckResult => {
    for (const position of positions) {
      const expectedPnL = (position.currentPrice - position.averagePrice) * position.quantity;
      if (Math.abs(expectedPnL - position.pnl) > 0.01) {
        return {
          name: 'pnl_consistency',
          passed: false,
          message: `PnL mismatch for ${position.symbol}: expected=${expectedPnL.toFixed(2)}, actual=${position.pnl.toFixed(2)}`,
          timestamp: Date.now(),
        };
      }
    }
    return {
      name: 'pnl_consistency',
      passed: true,
      message: 'All PnL calculations are consistent',
      timestamp: Date.now(),
    };
  }, []);

  const runAllChecks = useCallback((
    balances: Balance[],
    positions: Position[],
    bestBid: number,
    bestAsk: number
  ): InvariantCheckResult[] => {
    return [
      checkNonNegativeBalances(balances),
      checkBalanceConsistency(balances),
      checkPositivePositions(positions),
      checkOrderBookIntegrity(bestBid, bestAsk),
      checkPnLConsistency(positions),
    ];
  }, [
    checkNonNegativeBalances,
    checkBalanceConsistency,
    checkPositivePositions,
    checkOrderBookIntegrity,
    checkPnLConsistency,
  ]);

  return {
    checkNonNegativeBalances,
    checkBalanceConsistency,
    checkPositivePositions,
    checkOrderBookIntegrity,
    checkPnLConsistency,
    runAllChecks,
  };
};
