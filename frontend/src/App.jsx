import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import FileManager from './pages/FileManager'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import UploadFiles from './pages/UploadFiles'
import DedupCenter from './pages/DedupCenter'
import CleanupCenter from './pages/CleanupCenter'
import ScanDetail from './pages/ScanDetail'
import ScanHistory from './pages/ScanHistory'
import DuplicateExplorer from './pages/DuplicateExplorer'
import BlockExplorer from './pages/BlockExplorer'
import StorageAnalytics from './pages/StorageAnalytics'
import Reports from './pages/Reports'
import Profile from './pages/Profile'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/upload" element={<UploadFiles />} />
          <Route path="/files" element={<FileManager />} />
          <Route path="/dedup" element={<DedupCenter />} />
          <Route path="/analytics" element={<StorageAnalytics />} />
          <Route path="/history" element={<ScanHistory />} />
          <Route path="/history/:id" element={<ScanDetail />} />
          <Route path="/duplicates" element={<DuplicateExplorer />} />
          <Route path="/blocks" element={<BlockExplorer />} />
          <Route path="/cleanup" element={<CleanupCenter />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App