import { Link, useLocation, useNavigate } from 'react-router-dom'
import { logoutUser } from '../services/authService'
import { LayoutDashboard, Layers, LogOut } from 'lucide-react'
import PlanWithMeLogo from './PlanWithMeLogo'

export function AppSidebar() {
    const location = useLocation()
    const navigate = useNavigate()

    const isDashboardActive = location.pathname === '/dashboard'
    const isProjectsActive = location.pathname.startsWith('/projects') && !location.pathname.includes('/projects/')

    const handleLogout = () => {
        logoutUser()
        navigate('/login')
    }

    return (
        <>
            <aside className="hidden md:flex md:fixed md:top-0 md:left-0 md:h-screen w-64 flex-col bg-[#071030] px-5 py-7 text-[#f4f2f2] z-30 overflow-y-auto">
                {/* BRAND */}
                <Link
                    to="/dashboard"
                    className="flex mb-10 text-2xl font-bold tracking-wide hover:opacity-95 transition shrink-0  "
                >
                    <PlanWithMeLogo />
                </Link>

                <p className=" mb-3 text-lg font-bold uppercase tracking-wider text-[#f4f2f2] shrink-0">
                    Workspace
                </p>

                {/* NAV LINKS */}
                <nav className="space-y-2 flex-1">
                    <Link
                        to="/dashboard"
                        className={`flex items-center gap-3 text-[#071030] rounded-xl px-4 py-3 text-sm font-bold transition ${isDashboardActive
                            ? 'bg-[#c2c6dc]'
                            : 'text-gray-300 hover:bg-white/10 hover:text-white'
                            }`}
                    >
                        <LayoutDashboard size={16} />
                        Overview
                    </Link>

                    <Link
                        to="/projects"
                        className={`flex items-center text-[#071030] gap-3 rounded-xl px-4 py-3 text-sm font-bold transition ${isProjectsActive
                            ? 'bg-[#c2c6dc]'
                            : 'text-gray-300 hover:bg-white/10 hover:text-white'
                            }`}
                    >
                        <Layers size={16} />
                        Projects
                    </Link>
                </nav>

                {/* LOGOUT */}
                <div className="mt-auto border-[#f4f2f2] border-t pt-5">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-[#f4f2f2] transition hover:bg-white/10 hover:text-white"
                    >
                        <LogOut size={18} />
                        Log Out
                    </button>
                </div>
            </aside>
        </>
    )
}
