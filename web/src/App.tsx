import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Layout from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Collection } from './pages/Collection'
import { Analysis } from './pages/Analysis'
import { Tasks } from './pages/Tasks'
import { CollectionDetail } from './pages/CollectionDetail'
import './App.css'

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="collection" element={<Collection />} />
            <Route path="analysis" element={<Analysis />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="tasks/:id" element={<CollectionDetail />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
