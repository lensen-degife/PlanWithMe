import { useState, useRef, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTheme } from '../hooks/useTheme'
import { getStoredUser, logoutUser, getCurrentUser } from '../services/authService'
import type { AuthUser } from '../types/auth'
import { Search, X, SunMoon, Bell } from 'lucide-react'

interface HeaderNavProps {
    searchQuery: string
    onSearchChange: (query: string) => void
    searchPlaceholder?: string
    onMenuClick?: () => void
    searchSuggestions?: { id: string; label: string; description?: string | null }[]
}

interface NotificationItem {
    id: string
    title: string
    time: string
    read: boolean
}

export function HeaderNav({
    searchQuery,
    onSearchChange,
    searchPlaceholder = 'Search...',
    onMenuClick,
    searchSuggestions = []
}: HeaderNavProps) {
    const { theme, toggleTheme } = useTheme()
    const navigate = useNavigate()

    const [user, setUser] = useState<AuthUser | null>(() => getStoredUser())
    const [showProfileMenu, setShowProfileMenu] = useState(false)
    const [showNotifications, setShowNotifications] = useState(false)
    const [showSearchSuggestions, setShowSearchSuggestions] = useState(false)
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0)

    const [notifications, setNotifications] = useState<NotificationItem[]>([
        {
            id: '1',
            title: 'Welcome to PlanWithMe! Your workspace is ready.',
            time: 'Just now',
            read: false
        },
        {
            id: '2',
            title: 'Tip: Create projects and invite team members to collaborate.',
            time: '5m ago',
            read: false
        }
    ])

    const profileMenuRef = useRef<HTMLDivElement>(null)
    const notificationMenuRef = useRef<HTMLDivElement>(null)
    const searchRef = useRef<HTMLDivElement>(null)

    const matchingSuggestions = searchSuggestions
        .filter(suggestion => suggestion.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
        .slice(0, 6)

    const chooseSuggestion = (label: string) => {
        onSearchChange(label)
        setShowSearchSuggestions(false)
    }

    // Load user profile if not in storage
    useEffect(() => {
        if (!user) {
            getCurrentUser()
                .then(u => {
                    setUser(u)
                })
                .catch(() => {
                    // Ignore if unauthorized
                })
        }
    }, [user])

    // Close dropdowns when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node
            if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
                setShowProfileMenu(false)
            }
            if (notificationMenuRef.current && !notificationMenuRef.current.contains(target)) {
                setShowNotifications(false)
            }
            if (searchRef.current && !searchRef.current.contains(target)) {
                setShowSearchSuggestions(false)
            }
        }

        document.addEventListener('mousedown', handleClickOutside)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
        }
    }, [])

    const handleLogout = () => {
        logoutUser()
        navigate('/login')
    }

    const unreadCount = notifications.filter(n => !n.read).length

    const markAllRead = () => {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    }

    const clearNotification = (id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id))
    }

    const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'U'

    return (
        <header className=" sticky top-0 z-30 flex border-b border-[#e8e4e4]  backdrop-blur-md   bg-[#eff3fff1] flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 px-4 py-3 sm:px-8 sm:py-4 dark:border-gray-800 dark:bg-gray-900 transition-colors">

            {/* TOP ROW ON MOBILE / LEFT SECTION */}
            <div className="flex items-center justify-between gap-2.5 w-full sm:w-auto">
                <div className="flex items-center gap-2">
                    {/* MOBILE HAMBURGER BUTTON */}
                    {onMenuClick && (
                        <button
                            type="button"
                            onClick={onMenuClick}
                            className="md:hidden p-2 -ml-1 text-gray-700 hover:text-gray-900 rounded-lg hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 transition shrink-0"
                            aria-label="Open navigation menu"
                        >
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                    )}

                    {/* MOBILE BRAND LOGO */}
                    <Link
                        to="/dashboard"
                        className="md:hidden text-lg font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-1 shrink-0"
                    >
                        <span className="text-orange-400">◀</span> PlanWithMe
                    </Link>
                </div>

                {/* MOBILE CONTROLS (Theme, Notifs, Avatar) */}
                <div className="flex items-center gap-2 sm:hidden">
                    {/* THEME TOGGLE */}
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#edf1fa] text-gray-600 transition hover:bg-gray-200 hover:text-gray-900 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 text-sm"
                        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                    >
                        {theme === 'dark' ? '☀' : '☾'}
                    </button>

                    {/* USER INITIAL */}
                    <button
                        type="button"
                        onClick={() => {
                            setShowProfileMenu(prev => !prev)
                            setShowNotifications(false)
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700 dark:bg-blue-900 dark:text-blue-200 text-xs shadow-xs"
                        aria-label="Open profile menu"
                    >
                        {userInitial}
                    </button>
                </div>
            </div>

            {/* SEARCH FIELD */}
            <div className="relative w-full sm:flex-1 sm:max-w-md" ref={searchRef}>
                <Search
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                    type="text"
                    value={searchQuery}
                    role={searchSuggestions.length > 0 ? 'combobox' : undefined}
                    aria-autocomplete={searchSuggestions.length > 0 ? 'list' : undefined}
                    aria-expanded={searchSuggestions.length > 0 && showSearchSuggestions && Boolean(searchQuery.trim())}
                    aria-controls={searchSuggestions.length > 0 ? 'project-search-suggestions' : undefined}
                    onFocus={() => {
                        if (searchQuery.trim()) setShowSearchSuggestions(true)
                    }}
                    onChange={e => {
                        onSearchChange(e.target.value)
                        setActiveSuggestionIndex(0)
                        setShowSearchSuggestions(true)
                    }}
                    onKeyDown={e => {
                        if (e.key === 'Escape') setShowSearchSuggestions(false)
                        if (!showSearchSuggestions || matchingSuggestions.length === 0) return
                        if (e.key === 'ArrowDown') {
                            e.preventDefault()
                            setActiveSuggestionIndex(index => (index + 1) % matchingSuggestions.length)
                        }
                        if (e.key === 'ArrowUp') {
                            e.preventDefault()
                            setActiveSuggestionIndex(index => (index - 1 + matchingSuggestions.length) % matchingSuggestions.length)
                        }
                        if (e.key === 'Enter' && matchingSuggestions[activeSuggestionIndex]) {
                            e.preventDefault()
                            chooseSuggestion(matchingSuggestions[activeSuggestionIndex].label)
                        }
                    }}
                    placeholder={searchPlaceholder}
                    className=" w-full rounded-lg border-b border-gray-300
                                pl-11 pr-10 py-2.5 sm:py-3
                                text-sm outline-none transition
                                focus:border-b-2 focus:border-b-[#0a184399]
                                
                               "
                />
                {searchQuery && (
                    <button
                        type="button"
                        onClick={() => {
                            onSearchChange('')
                            setShowSearchSuggestions(false)
                        }}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2
                flex h-6 w-6 -translate-y-1/2
                items-center justify-center rounded-full
                text-gray-400 transition
                hover:bg-gray-200 hover:text-gray-600
                dark:hover:bg-gray-700 dark:hover:text-gray-200"
                    >
                        <X size={14} />
                    </button>
                )}
                {searchSuggestions.length > 0 && showSearchSuggestions && searchQuery.trim() && (
                    <div
                        id="project-search-suggestions"
                        role="listbox"
                        className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-xl dark:border-gray-700 dark:bg-gray-900"
                    >
                        {matchingSuggestions.length > 0 ? matchingSuggestions.map((suggestion, index) => (
                            <button
                                key={suggestion.id}
                                type="button"
                                role="option"
                                aria-selected={index === activeSuggestionIndex}
                                onMouseEnter={() => setActiveSuggestionIndex(index)}
                                onMouseDown={event => event.preventDefault()}
                                onClick={() => chooseSuggestion(suggestion.label)}
                                className={`flex w-full flex-col px-4 py-2.5 text-left transition ${index === activeSuggestionIndex
                                    ? 'bg-blue-50 text-[#071030] dark:bg-blue-950/50 dark:text-white'
                                    : 'text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-800'
                                    }`}
                            >
                                <span className="truncate text-sm font-semibold">{suggestion.label}</span>
                                {suggestion.description && (
                                    <span className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">{suggestion.description}</span>
                                )}
                            </button>
                        )) : (
                            <p className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">No matching projects.</p>
                        )}
                    </div>
                )}
            </div>

            {/* DESKTOP CONTROLS */}
            <div className="hidden sm:flex items-center gap-3">
                {/* THEME TOGGLE */}
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d2d2d253] text-gray-600 transition hover:bg-gray-200 hover:text-gray-900 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                    title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                >
                    {theme === 'dark' ? <SunMoon size={20} /> : <SunMoon size={20} />}
                </button>

                {/* NOTIFICATIONS DROPDOWN */}
                <div className="relative" ref={notificationMenuRef}>
                    <button
                        type="button"
                        onClick={() => {
                            setShowNotifications(prev => !prev)
                            setShowProfileMenu(false)
                        }}
                        className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#d2d2d253] text-[#071030] transition hover:bg-gray-200 hover:text-gray-900 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                        aria-label="Notifications"
                        aria-expanded={showNotifications}
                    >
                        <Bell size={20} />
                        {unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold text-white shadow-xs">
                                {unreadCount}
                            </span>
                        )}
                    </button>

                    {showNotifications && (
                        <div className="absolute right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-100 bg-white p-4 shadow-xl dark:border-gray-800 dark:bg-gray-900 z-50">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                                <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                                    Notifications
                                </h4>
                                {unreadCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={markAllRead}
                                        className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                                    >
                                        Mark all read
                                    </button>
                                )}
                            </div>

                            <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto">
                                {notifications.length === 0 ? (
                                    <p className="py-6 text-center text-xs text-gray-400">
                                        No notifications right now.
                                    </p>
                                ) : (
                                    notifications.map(item => (
                                        <div
                                            key={item.id}
                                            className={`group relative rounded-xl p-3 text-left transition ${item.read
                                                ? 'bg-gray-50 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400'
                                                : 'bg-blue-50/70 text-gray-800 font-medium dark:bg-blue-900/20 dark:text-gray-200'
                                                }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-xs leading-relaxed wrap-break">
                                                    {item.title}
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => clearNotification(item.id)}
                                                    className="opacity-0 group-hover:opacity-100 text-[10px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5"
                                                    aria-label="Dismiss notification"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                            <span className="mt-1 block text-[10px] text-gray-400">
                                                {item.time}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* USER PROFILE DROPDOWN */}
                <div className="relative" ref={profileMenuRef}>
                    <button
                        type="button"
                        onClick={() => {
                            setShowProfileMenu(prev => !prev)
                            setShowNotifications(false)
                        }}
                        className="flex items-center gap-3 rounded-full p-1 transition hover:bg-gray-100 dark:hover:bg-gray-800"
                        aria-label="User menu"
                        aria-expanded={showProfileMenu}
                    >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d2d2d253] font-semibold text-[#071030] dark:bg-blue-900 dark:text-blue-200">
                            {userInitial}
                        </div>
                    </button>

                    {showProfileMenu && (
                        <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-gray-100 bg-white p-4 shadow-xl dark:border-gray-800 dark:bg-gray-900 z-50">
                            <div className="border-b border-gray-100 pb-3 dark:border-gray-800">
                                <p className="text-sm font-bold text-[#071030] dark:text-white truncate">
                                    {user?.name || 'User'}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                    {user?.email || ''}
                                </p>
                            </div>

                            <div className="mt-2 border-t border-gray-100 pt-2 dark:border-gray-800">
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                                >
                                    <span>↪</span>
                                    Log Out
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* MOBILE PROFILE DROPDOWN IF OPEN */}
            {showProfileMenu && (
                <div className="sm:hidden absolute right-4 top-14 w-60 rounded-2xl border border-gray-100 bg-white p-3.5 shadow-xl dark:border-gray-800 dark:bg-gray-900 z-50" ref={profileMenuRef}>
                    <div className="border-b border-gray-100 pb-2.5 dark:border-gray-800">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {user?.name || 'User'}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                            {user?.email || ''}
                        </p>
                    </div>

                    <div className="mt-2 space-y-1">
                        <Link
                            to="/dashboard"
                            onClick={() => setShowProfileMenu(false)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                            <span>▦</span> Dashboard
                        </Link>
                        <Link
                            to="/projects"
                            onClick={() => setShowProfileMenu(false)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                            <span>▣</span> My Projects
                        </Link>
                    </div>

                    <div className="mt-2 border-t border-gray-100 pt-2 dark:border-gray-800">
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                            <span>↪</span> Log Out
                        </button>
                    </div>
                </div>
            )}
        </header>
    )
}
