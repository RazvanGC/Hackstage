import { useState } from 'react';
import SwapSheet from './SwapSheet';

// The „Schimbă” sheet for a journey from useJourney(): open(stepId) works out
// the variants right then, picking one swaps the step.
export function useSwapSheet(journey) {
  const [swap, setSwap] = useState(null); // { stepId, options }
  const close = () => setSwap(null);
  const pick = (option) => {
    journey.swap(swap.stepId, option);
    close();
  };
  return {
    open: (stepId) => setSwap({ stepId, options: journey.options(stepId) }),
    sheet: <SwapSheet options={swap?.options ?? null} onPick={pick} onClose={close} />,
  };
}
