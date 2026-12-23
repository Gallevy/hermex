import { useState } from 'react';

export function App() {
  const [count] = useState(0);
  return <p>{count}</p>;
}
