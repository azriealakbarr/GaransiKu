import { useState } from 'react'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <main>
      <h1>GaransiKu Starter</h1>
      <button type="button" onClick={() => setCount((prev) => prev + 1)}>
        Count is {count}
      </button>
    </main>
  )
}

export default App
