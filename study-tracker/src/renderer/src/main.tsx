import './assets/main.css'
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import UserProvider from './Context/userContext';
import TaskProvider from './Context/taskContext';



const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UserProvider>
      <TaskProvider>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </TaskProvider>
    </UserProvider>
  </StrictMode>
)
