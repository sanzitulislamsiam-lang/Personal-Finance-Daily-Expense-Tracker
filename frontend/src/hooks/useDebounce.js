import { useState, useEffect } from 'react';

// Returns `value` only after it has stopped changing for `delay` ms.
// Used by R15 so typing in the search box does not call the API on every key press.
export default function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
