import { useEffect, useState, useMemo, type SelectHTMLAttributes } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { getProjectById, updateProject, deleteProject, transferProjectOwnership } from '../services/projectService'
import { type TaskPagination, type Task, type TaskStatus, type TaskPriority } from '../types/task'
import {
    getProjectTasks,
    createTask,
    updateTask,
    deleteTask
} from '../services/taskService'
import {
    getProjectMembers,
    searchAvailableProjectMembers,
    addProjectMember,
    updateMemberRole,
    removeProjectMember
} from '../services/memberService'
import type { Project } from '../types/project'
import type { ProjectMember, ProjectRole } from '../types/projectMember'
import type { AvailableProjectUser } from '../services/memberService'
import {
    getTaskComments,
    createTaskComment,
    updateTaskComment,
    deleteTaskComment,
    type TaskComment
} from '../services/commentService'
import { HeaderNav } from '../components/HeaderNav'
import { AppSidebar } from '../components/AppSidebar'
import { getCurrentUser, getStoredUser, setStoredUser } from '../services/authService'
import axios from 'axios'

import { Loader2, MessageSquare, Trash2, SquarePen, ChevronDown } from 'lucide-react'

import CommentReactions from '../components/CommentReactions'

type Tab = 'overview' | 'tasks' | 'members'

interface DropdownSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
    variant?: 'compact' | 'form'
}

/** Styled select wrapper matching the app's light/dark surface palette and custom chevron. */
function DropdownSelect({ variant = 'compact', className = '', children, ...props }: DropdownSelectProps) {
    const baseClass =
        variant === 'form'
            ? 'w-full appearance-none cursor-pointer rounded-xl border border-[#d7e1f0] bg-[#eff3ff]/60 pl-4 pr-10 py-3 text-sm font-medium text-[#071030] outline-none transition hover:border-[#637ef6]/60 focus:border-[#637ef6] focus:bg-white focus:ring-2 focus:ring-[#637ef6]/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:hover:border-blue-500/60 dark:focus:border-blue-400 dark:focus:ring-blue-500/20'
            : 'w-full appearance-none cursor-pointer rounded-xl border border-[#d7e1f0] bg-[#eff3ff] pl-3 pr-8 py-2 text-xs font-semibold text-[#071030] shadow-md outline-none transition hover:border-[#637ef6]/60 hover:bg-white focus:border-[#637ef6] focus:ring-2 focus:ring-[#637ef6]/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:hover:border-blue-500/60 dark:hover:bg-gray-700/70 dark:focus:border-blue-400 dark:focus:ring-blue-500/20'

    const iconSize = variant === 'form' ? 16 : 14
    const iconPosition = variant === 'form' ? 'right-3.5' : 'right-2.5'

    return (
        <div className={`relative ${variant === 'form' ? 'w-full' : 'inline-flex items-center'}`}>
            <select {...props} className={`${baseClass} ${className}`.trim()}>
                {children}
            </select>
            <ChevronDown
                size={iconSize}
                className={`pointer-events-none absolute ${iconPosition} top-1/2 -translate-y-1/2 text-[#637ef6] dark:text-blue-400`}
                aria-hidden="true"
            />
        </div>
    )
}

function ProjectDetailsPage() {
    const { projectId } = useParams<{ projectId: string }>()
    const navigate = useNavigate()

    const [currentUser, setCurrentUser] = useState(getStoredUser)

    const [activeTab, setActiveTab] = useState<Tab>('overview')
    const [project, setProject] = useState<Project | null>(null)
    const [tasks, setTasks] = useState<Task[]>([])
    const [members, setMembers] = useState<ProjectMember[]>([])

    // Search query for tasks
    const [taskSearch, setTaskSearch] = useState('')

    // Project edit state
    const [showEditProjectModal, setShowEditProjectModal] = useState(false)
    const [editProjectName, setEditProjectName] = useState('')
    const [editProjectDescription, setEditProjectDescription] = useState('')
    const [savingProject, setSavingProject] = useState(false)
    const [editProjectError, setEditProjectError] = useState('')

    // Project delete state
    const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false)
    const [deletingProject, setDeletingProject] = useState(false)

    // Task creation state
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [priority, setPriority] = useState<TaskPriority>('MEDIUM')
    const [assigneeId, setAssigneeId] = useState<string>('')
    const [dueDate, setDueDate] = useState<string>('')
    const [creatingTask, setCreatingTask] = useState(false)

    // Member management state
    const [newMemberEmail, setNewMemberEmail] = useState('')
    const [addingMember, setAddingMember] = useState(false)
    const [availableUsers, setAvailableUsers] = useState<AvailableProjectUser[]>([])
    const [selectedAvailableUser, setSelectedAvailableUser] = useState<AvailableProjectUser | null>(null)
    const [searchingAvailableUsers, setSearchingAvailableUsers] = useState(false)
    const [memberSearch, setMemberSearch] = useState('')
    const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null)
    const [transferringOwnershipTo, setTransferringOwnershipTo] = useState<string | null>(null)

    const [loading, setLoading] = useState(true)
    const [loadingMembers, setLoadingMembers] = useState(false)
    const [loadingTasks, setLoadingTasks] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

    useEffect(() => {
        if (!message && !error) return

        const timeout = window.setTimeout(() => {
            setMessage('')
            setError('')
        }, 5000)

        return () => window.clearTimeout(timeout)
    }, [message, error])

    // Task editing state
    const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
    const [savingTask, setSavingTask] = useState(false)
    const [editTaskForm, setEditTaskForm] = useState({
        title: '',
        description: '',
        priority: 'MEDIUM' as TaskPriority,
        assigneeId: '',
        dueDate: ''
    })

    // Pagination
    const [pagination, setPagination] = useState<TaskPagination>({
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0
    })

    // Filters
    const [filters, setFilters] = useState({
        status: '',
        priority: '',
        assigneeId: ''
    })

    const [currentPage, setCurrentPage] = useState(1)
    const [taskRefresh, setTaskRefresh] = useState(0)

    // Task selection & comments
    const [selectedTask, setSelectedTask] = useState<Task | null>(null)
    const [comments, setComments] = useState<TaskComment[]>([])
    const [commentContent, setCommentContent] = useState('')
    const [commentsLoading, setCommentsLoading] = useState(false)
    const [submittingComment, setSubmittingComment] = useState(false)
    const [savingCommentId, setSavingCommentId] = useState<string | null>(null)
    const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
    const [editedCommentContent, setEditedCommentContent] = useState('')

    const [isMinimized, setIsMinimized] = useState(false)

    const inputClass =
        'w-full rounded-xl border border-[#d7e1f0] bg-[#eff3ff]/60 px-4 py-3 text-sm text-[#071030] outline-none transition focus:border-[#637ef6] focus:bg-white focus:ring-2 focus:ring-[#637ef6]/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-blue-400 dark:focus:ring-blue-500/20'

    const buttonClass =
        'rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'

    // Older sessions may have a token but no cached user profile.
    useEffect(() => {
        if (currentUser) return

        let isMounted = true
        getCurrentUser()
            .then(user => {
                if (!isMounted) return
                setStoredUser(user)
                setCurrentUser(user)
            })
            .catch(() => {
                // The protected route and API request handle expired sessions.
            })

        return () => {
            isMounted = false
        }
    }, [currentUser])

    // Determine user RBAC
    const currentUserRole: ProjectRole = useMemo(() => {
        if (!currentUser) return 'MEMBER'
        if (project?.ownerId === currentUser.id) return 'OWNER'
        const memberRecord = members.find(
            m => m.userId === currentUser.id || m.user?.id === currentUser.id
        )
        return memberRecord?.role || 'MEMBER'
    }, [currentUser, project, members])

    const isOwner = currentUserRole === 'OWNER'
    const canManageTasks = isOwner || currentUserRole === 'ADMIN'

    useEffect(() => {
        const query = newMemberEmail.trim()
        if (!projectId || !canManageTasks || query.length < 2 || selectedAvailableUser?.email === query) {
            return
        }

        let isCurrentSearch = true
        const timeout = window.setTimeout(async () => {
            try {
                setSearchingAvailableUsers(true)
                const results = await searchAvailableProjectMembers(projectId, query)
                if (isCurrentSearch) setAvailableUsers(results)
            } catch (err) {
                if (isCurrentSearch) {
                    setAvailableUsers([])
                    if (axios.isAxiosError(err)) {
                        setError(err.response?.data?.message || 'Could not search available users.')
                    }
                }
            } finally {
                if (isCurrentSearch) setSearchingAvailableUsers(false)
            }
        }, 300)

        return () => {
            isCurrentSearch = false
            window.clearTimeout(timeout)
        }
    }, [projectId, newMemberEmail, canManageTasks, selectedAvailableUser])

    // Load project and members
    useEffect(() => {
        if (!projectId) return

        const loadInitialData = async () => {
            try {
                setLoading(true)
                setError('')

                const projectData = await getProjectById(projectId)
                setProject(projectData)
                setEditProjectName(projectData.name)
                setEditProjectDescription(projectData.description || '')

                // Always use the members endpoint as the source of truth; the
                // project response may omit or contain a partial member list.
                setLoadingMembers(true)
                setMembers(await getProjectMembers(projectId))
            } catch (err: unknown) {
                console.error(err)
                if (axios.isAxiosError(err)) {
                    setError(err.response?.data?.message || 'Failed to load project details.')
                } else {
                    setError('Failed to load project details.')
                }
            } finally {
                setLoadingMembers(false)
                setLoading(false)
            }
        }

        loadInitialData()
    }, [projectId])

    // Load filtered tasks
    useEffect(() => {
        if (!projectId) return

        const loadFilteredTasks = async () => {
            try {
                setLoadingTasks(true)

                const result = await getProjectTasks(projectId, {
                    status: (filters.status as TaskStatus) || undefined,
                    priority: (filters.priority as TaskPriority) || undefined,
                    assigneeId: filters.assigneeId || undefined,
                    page: currentPage,
                    limit: 10
                })

                setTasks(result.tasks)
                setPagination(result.pagination)
            } catch (err: unknown) {
                console.error(err)
                if (axios.isAxiosError(err)) {
                    setError(err.response?.data?.message || 'Failed to load tasks.')
                } else {
                    setError('Failed to load tasks.')
                }
            } finally {
                setLoadingTasks(false)
            }
        }

        loadFilteredTasks()
    }, [projectId, filters, currentPage, taskRefresh])

    // Load comments for selected task
    const selectedTaskId = selectedTask?.id
    useEffect(() => {
        if (!projectId || !selectedTaskId) return

        let isMounted = true
        const loadComments = async () => {
            try {
                setCommentsLoading(true)
                const result = await getTaskComments(projectId, selectedTaskId)
                if (isMounted) {
                    setComments(result || [])
                }
            } catch (err) {
                console.error(err)
                if (isMounted) {
                    setError('Failed to load comments.')
                }
            } finally {
                if (isMounted) {
                    setCommentsLoading(false)
                }
            }
        }

        loadComments()
        return () => {
            isMounted = false
        }
    }, [projectId, selectedTaskId])

    // Project Actions: Edit Project
    const handleSaveProject = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!projectId || !project) return

        const trimmed = editProjectName.trim()
        if (!trimmed) {
            setEditProjectError('Project name cannot be empty.')
            return
        }

        try {
            setSavingProject(true)
            setEditProjectError('')

            await updateProject(projectId, {
                name: trimmed,
                description: editProjectDescription.trim() || null,
                version: project.version ?? 0
            })

            setProject(prev =>
                prev
                    ? {
                        ...prev,
                        name: trimmed,
                        description: editProjectDescription.trim() || null,
                        version: (prev.version ?? 0) + 1
                    }
                    : null
            )

            setMessage('Project details updated successfully.')
            setShowEditProjectModal(false)
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                if (err.response?.status === 409) {
                    setEditProjectError('This project was modified by another user. Please refresh and try again.')
                } else {
                    setEditProjectError(err.response?.data?.message || 'Failed to update project.')
                }
            } else {
                setEditProjectError('Failed to update project.')
            }
        } finally {
            setSavingProject(false)
        }
    }

    // Project Actions: Delete Project
    const handleDeleteProject = async () => {
        if (!projectId) return

        try {
            setDeletingProject(true)
            await deleteProject(projectId)
            navigate('/projects')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to delete project.')
            } else {
                setError('Failed to delete project.')
            }
            setShowDeleteProjectModal(false)
        } finally {
            setDeletingProject(false)
        }
    }

    // Task Actions: Create Task
    const handleCreateTask = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!projectId || !title.trim()) return

        try {
            setCreatingTask(true)
            await createTask(projectId, {
                title: title.trim(),
                description: description.trim() || undefined,
                priority,
                assigneeId: assigneeId || null,
                dueDate: dueDate ? new Date(dueDate).toISOString() : null
            })

            setTitle('')
            setDescription('')
            setPriority('MEDIUM')
            setAssigneeId('')
            setDueDate('')
            setMessage('Task created successfully.')
            setError('')
            setShowTaskForm(false)
            setTaskRefresh(prev => prev + 1)
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to create task.')
            } else {
                setError('Failed to create task.')
            }
        } finally {
            setCreatingTask(false)
        }
    }

    const applyTaskUpdate = (task: Task, updated: Task | undefined, fallbackFields: Partial<Task>) => {
        const hasValidTask = Boolean(updated && typeof updated === 'object' && 'id' in updated && 'status' in updated)
        const nextTask: Task = hasValidTask
            ? (updated as Task)
            : { ...task, ...fallbackFields, version: task.version + 1 }

        setTasks(prev =>
            prev.map(item => (item.id === task.id ? nextTask : item))
        )

        if (selectedTask?.id === task.id) {
            setSelectedTask(nextTask)
        }

        if (!hasValidTask) {
            setTaskRefresh(prev => prev + 1)
        }
    }

    // Task Actions: Status Change
    const handleStatusChange = async (task: Task, status: TaskStatus) => {
        if (!projectId) return

        try {
            const updated = await updateTask(projectId, task.id, {
                status,
                version: task.version
            })

            applyTaskUpdate(task, updated, { status })

            setMessage('Task status updated.')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                if (err.response?.status === 409) {
                    setError('Task was modified by another user. Refreshing task list...')
                    setTaskRefresh(prev => prev + 1)
                } else {
                    setError(err.response?.data?.message || 'Failed to update task status.')
                }
            } else {
                setError('Failed to update task.')
            }
        }
    }

    // Task Actions: Delete Task
    const handleDeleteTask = async (taskId: string) => {
        if (!projectId || !window.confirm('Are you sure you want to delete this task?')) return

        try {
            await deleteTask(projectId, taskId)

            setTasks(prev => prev.filter(t => t.id !== taskId))
            if (selectedTask?.id === taskId) {
                setSelectedTask(null)
            }

            setMessage('Task deleted successfully.')
            setError('')
            setTaskRefresh(prev => prev + 1)
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to delete task.')
            } else {
                setError('Failed to delete task.')
            }
        }
    }

    // Task Actions: Start Edit
    const startEditingTask = (task: Task) => {
        setEditingTaskId(task.id)
        setEditTaskForm({
            title: task.title,
            description: task.description ?? '',
            priority: task.priority,
            assigneeId: task.assigneeId ?? '',
            dueDate: task.dueDate?.slice(0, 10) ?? ''
        })
    }

    // Task Actions: Save Edit
    const saveTaskChanges = async (task: Task) => {
        if (!projectId) return

        const payload = {
            title: editTaskForm.title.trim(),
            description: editTaskForm.description.trim() || null,
            priority: editTaskForm.priority,
            assigneeId: editTaskForm.assigneeId || null,
            dueDate: editTaskForm.dueDate ? new Date(editTaskForm.dueDate).toISOString() : null,
            version: task.version
        }

        try {
            setSavingTask(true)
            const updated = await updateTask(projectId, task.id, payload)

            applyTaskUpdate(task, updated, {
                title: payload.title,
                description: payload.description,
                priority: payload.priority,
                assigneeId: payload.assigneeId,
                dueDate: payload.dueDate
            })

            setEditingTaskId(null)
            setMessage('Task updated successfully.')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                if (err.response?.status === 409) {
                    setError('Task was modified concurrently by another user. Refreshing...')
                    setTaskRefresh(prev => prev + 1)
                } else {
                    setError(err.response?.data?.message || 'Could not update task.')
                }
            } else {
                setError('Could not update task.')
            }
        } finally {
            setSavingTask(false)
        }
    }

    // Member Actions: Add Member
    const handleAddMember = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!projectId || !newMemberEmail.trim()) return

        try {
            setAddingMember(true)
            const newMember = await addProjectMember(projectId, newMemberEmail.trim())

            setMembers(prev => prev.some(member => member.userId === newMember.userId)
                ? prev.map(member => member.userId === newMember.userId ? newMember : member)
                : [...prev, newMember])
            setNewMemberEmail('')
            setSelectedAvailableUser(null)
            setAvailableUsers([])
            setMessage('Member added successfully.')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to add member.')
            } else {
                setError('Failed to add member.')
            }
        } finally {
            setAddingMember(false)
        }
    }

    // Member Actions: Role Change
    const handleRoleChange = async (member: ProjectMember, role: ProjectRole) => {
        if (!projectId || !isOwner || role === member.role || role === 'OWNER' || updatingMemberId) return

        try {
            setUpdatingMemberId(member.userId)
            const updated = await updateMemberRole(projectId, member.userId, role)
            setMembers(prev =>
                prev.map(item => (item.userId === updated.userId ? updated : item))
            )
            setMessage('Member role updated.')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to update member role.')
            } else {
                setError('Failed to update member role.')
            }
        } finally {
            setUpdatingMemberId(null)
        }
    }

    // Member Actions: Remove Member
    const handleRemoveMember = async (memberId: string) => {
        const mayRemove = isOwner || (currentUserRole === 'ADMIN' && members.some(item => item.userId === memberId && item.role === 'MEMBER'))
        if (!projectId || !mayRemove || updatingMemberId || !window.confirm('Are you sure you want to remove this member from the project?')) return

        try {
            setUpdatingMemberId(memberId)
            await removeProjectMember(projectId, memberId)
            setMembers(prev => prev.filter(m => m.userId !== memberId && m.id !== memberId))
            setMessage('Member removed successfully.')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to remove member.')
            } else {
                setError('Failed to remove member.')
            }
        } finally {
            setUpdatingMemberId(null)
        }
    }

    // Member Actions: Transfer Ownership
    const handleTransferOwnership = async (member: ProjectMember) => {
        if (!projectId || !isOwner || member.role === 'OWNER' || transferringOwnershipTo) return
        if (!window.confirm(`Transfer project ownership to ${member.user.name}? Your role will become Admin.`)) return

        try {
            setTransferringOwnershipTo(member.userId)
            await transferProjectOwnership(projectId, member.userId)
            const refreshedProject = await getProjectById(projectId)
            setProject(refreshedProject)
            setMembers(await getProjectMembers(projectId))
            setMessage(`Project ownership transferred to ${member.user.name}.`)
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to transfer ownership.')
            } else {
                setError('Failed to transfer ownership.')
            }
        } finally {
            setTransferringOwnershipTo(null)
        }
    }

    // Comment Actions: Create
    const handleCreateComment = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!projectId || !selectedTask || !commentContent.trim()) return

        try {
            setSubmittingComment(true)
            const newComment = await createTaskComment(
                projectId,
                selectedTask.id,
                commentContent.trim()
            )

            setComments(prev => [...prev, newComment])
            setCommentContent('')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to create comment.')
            } else {
                setError('Failed to create comment.')
            }
        } finally {
            setSubmittingComment(false)
        }
    }

    // Comment Actions: Update
    const handleUpdateComment = async (commentId: string) => {
        if (!projectId || !selectedTask || !editedCommentContent.trim()) return

        const trimmedContent = editedCommentContent.trim()

        try {
            setSavingCommentId(commentId)
            const updated = await updateTaskComment(
                projectId,
                selectedTask.id,
                commentId,
                trimmedContent
            )

            setComments(prev =>
                prev.map(c => {
                    if (c.id !== commentId) return c
                    if (!updated || typeof updated !== 'object' || !('id' in updated)) {
                        return { ...c, content: trimmedContent }
                    }
                    return {
                        ...c,
                        ...updated,
                        likes: updated.likes ?? c.likes,
                        dislikes: updated.dislikes ?? c.dislikes,
                        userReaction: updated.userReaction !== undefined ? updated.userReaction : c.userReaction,
                    }
                })
            )
            setEditingCommentId(null)
            setEditedCommentContent('')
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to update comment.')
            } else {
                setError('Failed to update comment.')
            }
        } finally {
            setSavingCommentId(null)
        }
    }

    // Comment Actions: Delete
    const handleDeleteComment = async (commentId: string) => {
        if (!projectId || !selectedTask) return
        if (!window.confirm('Are you sure you want to delete this comment?')) return

        try {
            await deleteTaskComment(projectId, selectedTask.id, commentId)
            setComments(prev => prev.filter(c => c.id !== commentId))
            setError('')
        } catch (err: unknown) {
            console.error(err)
            if (axios.isAxiosError(err)) {
                setError(err.response?.data?.message || 'Failed to delete comment.')
            } else {
                setError('Failed to delete comment.')
            }
        }
    }

    // Client-side search filtering on loaded tasks
    const filteredTasks = useMemo(() => {
        const query = taskSearch.trim().toLowerCase()
        if (!query) return tasks
        return tasks.filter(
            t =>
                t.title.toLowerCase().includes(query) ||
                (t.description || '').toLowerCase().includes(query)
        )
    }, [tasks, taskSearch])

    const filteredMembers = useMemo(() => {
        const query = memberSearch.trim().toLowerCase()
        if (!query) return members
        return members.filter(
            m =>
                (m.user?.name || '').toLowerCase().includes(query) ||
                (m.user?.email || '').toLowerCase().includes(query) ||
                m.role.toLowerCase().includes(query)
        )
    }, [members, memberSearch])

    // Derived statistics
    const completedTasks = tasks.filter(t => t.status === 'DONE').length
    const inProgressTasks = tasks.filter(t => t.status === 'IN_PROGRESS').length
    const progress =
        pagination.total > 0
            ? Math.round((completedTasks / pagination.total) * 100)
            : 0

    const statusClass = (status: TaskStatus) => {
        switch (status) {
            case 'DONE':
                return 'bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300'
            case 'IN_PROGRESS':
                return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
            case 'REVIEW':
                return 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
            default:
                return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
        }
    }
    const [showTaskForm, setShowTaskForm] = useState(false);

    return <>
        <HeaderNav
            searchQuery={taskSearch}
            onSearchChange={setTaskSearch}
            searchPlaceholder={project ? `Search tasks in ${project.name}...` : 'Search tasks...'}
        />
        <AppSidebar />

        <div className="min-h-screen bg-[#edf1fa] dark:bg-gray-950 flex transition-colors relative ">
            <main className="min-w-0 flex-1 flex flex-col md:ml-64">

                {
                    loading ? (
                        <div className="flex flex-col min-h-screen items-center justify-center p-12">
                            <Loader2 className="h-6 w-6 animate-spin text-[#637ef6] dark:text-blue-400" />
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading project details...</p>

                        </div>

                    ) : !project ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                        </div>
                    ) : (
                        <div className="space-y-5 sm:space-y-6 p-4 sm:p-6 md:p-8 flex-1 max-w-full">
                            {/* BREADCRUMB & HEADER */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                                        <Link to="/dashboard" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
                                            Dashboard
                                        </Link>
                                        <span>›</span>
                                        <Link to="/projects" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
                                            Projects
                                        </Link>
                                        <span>›</span>
                                        <span className="font-medium text-gray-800 dark:text-gray-200 truncate">{project.name}</span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3">

                                    {canManageTasks && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditProjectName(project.name)
                                                setEditProjectDescription(project.description || '')
                                                setEditProjectError('')
                                                setShowEditProjectModal(true)
                                            }}
                                            className="main_btn flex gap-2 align-center justify-center p-4"
                                        >
                                            <SquarePen />
                                        </button>
                                    )}

                                    {isOwner && (
                                        <button
                                            type="button"
                                            onClick={() => setShowDeleteProjectModal(true)}
                                            className="sub_btn p-4"
                                        >
                                            <Trash2 />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* ALERTS */}
                            {message && (
                                <div className="fixed right-10 bottom-20 z-70 flex items-center justify-center gap-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 shadow-lg animate-slide-in-right dark:border-green-900/50 dark:bg-green-950/90 dark:text-green-300">
                                    <span>{message}</span>
                                    <button
                                        type="button"
                                        onClick={() => setMessage('')}
                                        className="font-bold hover:opacity-75"
                                        aria-label="Close notification"
                                    >
                                        ✕
                                    </button>
                                </div>
                            )}

                            {error && (
                                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
                                    <span>{error}</span>
                                    <button type="button" onClick={() => setError('')} className="font-bold">
                                        ✕
                                    </button>
                                </div>
                            )}

                            {/* PROJECT SUMMARY STATS */}
                            <section className="rounded-2xl shadow-md bg-[#edf1fa] p-5 sm:p-6 dark:border-gray-800 dark:bg-gray-900">
                                <div className="flex flex-wrap items-center justify-between gap-6">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-4">
                                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-md text-2xl font-bold text-[#637ef6] dark:bg-blue-950/50 dark:text-blue-400">
                                                {project.name.charAt(0).toUpperCase()}
                                            </div>

                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h2 className="text-xl font-bold text-[#071030] dark:text-white">
                                                        {project.name}
                                                    </h2>
                                                    <span className="rounded-full shadow-md px-2.5 py-0.5 text-xs font-semibold text-[#637ef6] dark:bg-blue-950/50 dark:text-blue-400">
                                                        v{project.version ?? 0}
                                                    </span>
                                                </div>
                                                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                                    {project.description || 'No description provided.'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-6 max-w-lg">
                                            <div className="mb-2 flex justify-between text-sm">
                                                <span className="text-[#99a1af] dark:text-gray-400">Project progress</span>
                                                <span className="font-semibold text-gray-800 dark:text-gray-200">{progress}%</span>
                                            </div>
                                            <div className="h-2.5 overflow-hidden shadow rounded-full bg-[#99a1af3e] dark:bg-gray-800">
                                                <div
                                                    className="h-full rounded-full bg-linear-to-r from-blue-600 to-emerald-500 transition-all duration-300"
                                                    style={{ width: `${progress}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                                        <div className="rounded-xl shadow-md p-4 dark:bg-gray-800/50">
                                            <p className="text-xs text-gray-400 dark:text-gray-500">Total tasks</p>
                                            <p className="mt-1 text-2xl font-bold text-[#475569] dark:text-white">{pagination.total}</p>
                                        </div>

                                        <div className="rounded-xl shadow-md p-4 dark:bg-gray-800/50">
                                            <p className="text-xs text-gray-400 dark:text-gray-500">In progress</p>
                                            <p className="mt-1 text-2xl font-bold text-[#D97706] dark:text-blue-400">{inProgressTasks}</p>
                                        </div>

                                        <div className="rounded-xl shadow-md p-4 dark:bg-gray-800/50">
                                            <p className="text-xs text-gray-400 dark:text-gray-500">Team members</p>
                                            <p className="mt-1 text-2xl font-bold text-[#0284C7] dark:text-white">{members.length}</p>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* TABS */}
                            <div className="flex gap-4 sm:gap-7 border-b border-gray-200 dark:border-gray-800 overflow-x-auto pb-0.5">
                                {(['overview', 'tasks', 'members'] as Tab[]).map(tab => (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        className={`border-b-2 px-1 pb-3 text-sm font-semibold capitalize transition whitespace-nowrap ${activeTab === tab
                                            ? 'border-[#353bb3] text-[#353bb3] dark:border-blue-400 dark:text-blue-400'
                                            : 'border-transparent text-gray-500 hover:text-[#353bb3] dark:text-gray-400 dark:hover:text-blue-300'
                                            }`}
                                    >
                                        {tab === 'overview' ? 'Overview' : tab === 'tasks' ? `Tasks (${pagination.total})` : `Members (${members.length})`}
                                    </button>
                                ))}
                            </div>

                            {/* OVERVIEW TAB */}
                            {activeTab === 'overview' && (
                                <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                                    <div className="space-y-6 xl:col-span-2">
                                        <section className="rounded-2xl p-6 shadow-md dark:border-gray-800 dark:bg-gray-900">
                                            <div className="mb-5 flex items-center justify-between">
                                                <h2 className="font-bold text-gray-900 dark:text-white">
                                                    Recent Tasks
                                                </h2>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab('tasks')}
                                                    className="text-sm font-semibold text-[#637ef6] hover:underline dark:text-blue-400"
                                                >
                                                    View all tasks →
                                                </button>
                                            </div>

                                            {tasks.length === 0 ? (
                                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                                    No tasks created for this project yet.
                                                </p>
                                            ) : (
                                                <div className="space-y-3">
                                                    {tasks.slice(0, 5).map(task => (
                                                        <div
                                                            key={task.id}
                                                            onClick={() => {
                                                                setSelectedTask(task)
                                                                setActiveTab('tasks')
                                                            }}
                                                            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-50 bg-gray-50/50 p-4 transition hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-800/40 dark:hover:bg-gray-800"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="truncate text-sm font-semibold text-gray-800 dark:text-gray-200">
                                                                    {task.title}
                                                                </p>
                                                                <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                                                                    {task.priority} priority • {task.dueDate ? `Due ${new Date(task.dueDate).toLocaleDateString()}` : 'No due date'}
                                                                </p>
                                                            </div>

                                                            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusClass(task.status)}`}>
                                                                {task.status.replace('_', ' ')}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </section>
                                    </div>

                                    {/* RIGHT OVERVIEW COLUMN */}
                                    <div className="space-y-6">
                                        <section className="rounded-2xl p-6 shadow-md dark:border-gray-800 dark:bg-gray-900">
                                            <h2 className="font-bold text-gray-900 dark:text-white">
                                                Completion Status
                                            </h2>

                                            <div className="mt-6 flex justify-center">
                                                <div
                                                    className="flex h-36 w-36 items-center justify-center rounded-full"
                                                    style={{
                                                        background: `conic-gradient(#2563eb 0%, #10b981 ${progress}%, #e5e7eb ${progress}% 100%)`
                                                    }}
                                                >
                                                    <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-[#edf1fa] dark:bg-gray-900">
                                                        <span className="text-2xl font-bold text-gray-900 dark:text-white">{progress}%</span>
                                                        <span className="text-xs text-gray-400">Completed</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-6 space-y-3 text-sm">
                                                <div className="flex justify-between text-[#06d95a] dark:text-gray-400">
                                                    <span>Completed</span>
                                                    <span className="font-semibold text-[#06d95a] dark:text-white">{completedTasks}</span>
                                                </div>
                                                <div className="flex justify-between text-[#D97706] dark:text-gray-400">
                                                    <span>In progress</span>
                                                    <span className="font-semibold text-[#D97706] dark:text-blue-400">{inProgressTasks}</span>
                                                </div>
                                                <div className="flex justify-between text-[#0284C7] dark:text-gray-400">
                                                    <span>Team members</span>
                                                    <span className="font-semibold text-[#0284C7] dark:text-white">{members.length}</span>
                                                </div>
                                            </div>
                                        </section>

                                        <section className="rounded-2xl shadow-md p-6 dark:border-gray-800 dark:bg-gray-900">
                                            <div className="mb-4 flex items-center justify-between">
                                                <h2 className="font-bold text-gray-900 dark:text-white">
                                                    Team
                                                </h2>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab('members')}
                                                    className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                                                >
                                                    Manage →
                                                </button>
                                            </div>

                                            <div className="space-y-3">
                                                {members.slice(0, 4).map(member => (
                                                    <div key={member.id} className="flex items-center gap-3">
                                                        <div className="flex h-9 w-9 items-center shadow-md justify-center rounded-full text-sm font-bold text-[#637ef6] dark:bg-blue-950/50 dark:text-blue-400">
                                                            {member.user.name.charAt(0).toUpperCase()}
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="truncate text-xs font-semibold text-gray-800 dark:text-gray-200">
                                                                {member.user.name}
                                                            </p>
                                                            <p className="text-[11px] text-gray-400">
                                                                {member.role}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </section>
                                    </div>
                                </div>
                            )}

                            {/* TASKS TAB */}
                            {activeTab === 'tasks' && (

                                <div className="space-y-6">
                                    <section className="flex flex-wrap items-center rounded-2xl p-4 dark:border-gray-800 dark:bg-gray-900">
                                        <div className='flex flex-wrap items-center gap-2'>
                                            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                                Filters:
                                            </span>

                                            <DropdownSelect
                                                value={filters.status}
                                                onChange={e => {
                                                    setFilters(f => ({ ...f, status: e.target.value }))
                                                    setCurrentPage(1)
                                                }}
                                            >
                                                <option value="">All statuses</option>
                                                <option value="TODO">To Do</option>
                                                <option value="IN_PROGRESS">In Progress</option>
                                                <option value="REVIEW">Review</option>
                                                <option value="DONE">Done</option>
                                            </DropdownSelect>

                                            <DropdownSelect
                                                value={filters.priority}
                                                onChange={e => {
                                                    setFilters(f => ({ ...f, priority: e.target.value }))
                                                    setCurrentPage(1)
                                                }}
                                            >
                                                <option value="">All priorities</option>
                                                <option value="LOW">Low</option>
                                                <option value="MEDIUM">Medium</option>
                                                <option value="HIGH">High</option>
                                                <option value="URGENT">Urgent</option>
                                            </DropdownSelect>

                                            <DropdownSelect
                                                value={filters.assigneeId}
                                                onChange={e => {
                                                    setFilters(f => ({ ...f, assigneeId: e.target.value }))
                                                    setCurrentPage(1)
                                                }}
                                            >
                                                <option value="">All assignees</option>
                                                {members.map(member => (
                                                    <option key={member.userId} value={member.userId}>
                                                        {member.user.name}
                                                    </option>
                                                ))}
                                            </DropdownSelect>

                                            {(filters.status || filters.priority || filters.assigneeId || taskSearch) && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setFilters({ status: '', priority: '', assigneeId: '' })
                                                        setTaskSearch('')
                                                        setCurrentPage(1)
                                                    }}
                                                    className="ml-auto text-xs font-semibold text-[#637ef6] hover:underline dark:text-blue-400"
                                                >
                                                    Clear filters
                                                </button>
                                            )}

                                        </div>
                                        {canManageTasks &&
                                            <button className='main_btn max-w-45 ml-auto right-2'
                                                onClick={() => { setShowTaskForm(true) }}
                                            >
                                                + Create a New Task
                                            </button>
                                        }
                                    </section>

                                    {/* CREATE TASK SECTION */}
                                    {
                                        showTaskForm && (
                                            <div
                                                className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-md p-4"
                                                onClick={() => { setShowTaskForm(false) }}
                                            >

                                                <section
                                                    onClick={e => e.stopPropagation()}
                                                    className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-5 shadow-xl sm:p-6 dark:border-gray-800 dark:bg-gray-900">
                                                    <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
                                                        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                                            Create a New Task
                                                        </h2>
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowTaskForm(false)}
                                                            className="text-gray-400 transition hover:text-gray-600 dark:hover:text-gray-200"
                                                            aria-label="Close create task modal"
                                                        >
                                                            ✕
                                                        </button>
                                                    </div>

                                                    <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
                                                        <div>
                                                            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                                                Task title <span className="text-red-500">*</span>
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={title}
                                                                onChange={e => setTitle(e.target.value)}
                                                                placeholder="Task title (e.g. Design wireframes)"
                                                                required
                                                                className={inputClass}
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                                                Description
                                                            </label>
                                                            <textarea
                                                                value={description}
                                                                onChange={e => setDescription(e.target.value)}
                                                                placeholder="Optional task description and deliverables..."
                                                                rows={3}
                                                                className={inputClass}
                                                            />
                                                        </div>

                                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                            <div>
                                                                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                                                    Priority
                                                                </label>
                                                                <DropdownSelect
                                                                    variant="form"
                                                                    value={priority}
                                                                    onChange={e => setPriority(e.target.value as TaskPriority)}
                                                                >
                                                                    <option value="LOW">Low priority</option>
                                                                    <option value="MEDIUM">Medium priority</option>
                                                                    <option value="HIGH">High priority</option>
                                                                    <option value="URGENT">Urgent priority</option>
                                                                </DropdownSelect>
                                                            </div>

                                                            <div>
                                                                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                                                    Assignee
                                                                </label>
                                                                <DropdownSelect
                                                                    variant="form"
                                                                    value={assigneeId}
                                                                    onChange={e => setAssigneeId(e.target.value)}
                                                                >
                                                                    <option value="">Unassigned</option>
                                                                    {members.map(member => (
                                                                        <option key={member.userId} value={member.userId}>
                                                                            {member.user.name} ({member.role})
                                                                        </option>
                                                                    ))}
                                                                </DropdownSelect>
                                                            </div>

                                                            <div>
                                                                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                                                    Due Date
                                                                </label>
                                                                <input
                                                                    type="date"
                                                                    value={dueDate}
                                                                    onChange={e => setDueDate(e.target.value)}
                                                                    className={inputClass}
                                                                />
                                                            </div>
                                                        </div>

                                                        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowTaskForm(false)}
                                                                className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-semibold text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="submit"
                                                                disabled={creatingTask || !title.trim()}
                                                                className={`${buttonClass} relative inline-flex items-center justify-center`}
                                                            >
                                                                {creatingTask && (
                                                                    <span
                                                                        className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                                                                        aria-hidden="true"
                                                                    />
                                                                )}
                                                                <span className={creatingTask ? 'invisible' : ''}>Create Task</span>
                                                            </button>
                                                        </div>
                                                    </form>
                                                </section>
                                            </div>
                                        )
                                    }

                                    {/* FILTERS SECTION */}


                                    {/* TASK LIST */}
                                    <section className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                                Tasks ({pagination.total})
                                            </h2>
                                            {loadingTasks && (
                                                <span className="text-xs text-gray-400"><Loader2 /> Updating tasks...</span>
                                            )}
                                        </div>

                                        {filteredTasks.length === 0 && !loadingTasks ? (
                                            <div className="rounded-2xl p-10 text-center shadow-md dark:border-gray-800 dark:bg-gray-900">
                                                <p className="font-semibold text-gray-700 dark:text-gray-300">No tasks found</p>
                                                <p className="mt-1 text-xs text-gray-400">
                                                    {taskSearch
                                                        ? `No tasks match search "${taskSearch}".`
                                                        : 'Try adjusting your filters or create a new task.'}
                                                </p>
                                            </div>
                                        ) : (
                                            filteredTasks.map(task => {
                                                const assigneeMember = members.find(m => m.userId === task.assigneeId)
                                                const isAssignedToMe = task.assigneeId === currentUser?.id
                                                const canEditThisTask = canManageTasks || isAssignedToMe

                                                return (
                                                    <article
                                                        key={task.id}
                                                        className={`rounded-2xl  p-5 shadow-md transition hover:shadow-md dark:border-gray-800 dark:bg-gray-900 ${selectedTask?.id === task.id
                                                            ? 'ring-2 ring-blue-500/50 border-blue-500'
                                                            : 'border-gray-100'
                                                            }`}
                                                    >
                                                        <div className="flex flex-wrap items-start justify-between gap-4">
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setSelectedTask(task)
                                                                            setIsMinimized(false)
                                                                        }}
                                                                        className="text-left text-base font-bold text-gray-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400 transition"
                                                                    >
                                                                        {task.title}

                                                                    </button>
                                                                    <span className="text-[11px] text-gray-400">
                                                                        v{task.version}
                                                                    </span>

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setSelectedTask(task)
                                                                            setIsMinimized(false)
                                                                        }}
                                                                        aria-label={`Open comments for ${task.title}`}
                                                                        className="rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-[#6c0350] hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-400 transition"
                                                                    >
                                                                        <MessageSquare size={14} />
                                                                    </button>
                                                                </div>

                                                                <p className="mt-1.5 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                                                                    {task.description || 'No description provided.'}
                                                                </p>

                                                                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                                                                    <span className="rounded-full bg-orange-50 px-3 py-1 font-semibold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                                                                        {task.priority}
                                                                    </span>

                                                                    <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                                                        👤 {assigneeMember ? assigneeMember.user.name : 'Unassigned'}
                                                                    </span>

                                                                    {task.dueDate && (
                                                                        <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                                                            📅 {new Date(task.dueDate).toLocaleDateString()}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <DropdownSelect
                                                                    value={task.status}
                                                                    onChange={e => handleStatusChange(task, e.target.value as TaskStatus)}
                                                                >
                                                                    <option value="TODO">To do</option>
                                                                    <option value="IN_PROGRESS">In progress</option>
                                                                    <option value="REVIEW">Review</option>
                                                                    <option value="DONE">Done</option>
                                                                </DropdownSelect>

                                                                {canEditThisTask && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => startEditingTask(task)}
                                                                        className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 transition"
                                                                    >
                                                                        <SquarePen size={14} />
                                                                    </button>
                                                                )}

                                                                {canManageTasks && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteTask(task.id)}
                                                                        className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/40 transition"
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}

                                                            </div>
                                                        </div>

                                                        {/* INLINE EDIT FORM */}
                                                        {editingTaskId === task.id && (
                                                            <div
                                                                className="fixed inset-0 z-100 flex items-center justify-center bg-black/30 backdrop-blur-md p-4"
                                                                onClick={() => setEditingTaskId(null)}
                                                            >
                                                                <div
                                                                    onClick={e => e.stopPropagation()}
                                                                    className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-5 shadow-xl sm:p-6 dark:border-gray-800 dark:bg-gray-900"
                                                                >
                                                                    <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
                                                                        <h4 className="text-lg font-bold text-[#001568] dark:text-white">
                                                                            Edit Task
                                                                        </h4>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setEditingTaskId(null)}
                                                                            aria-label="Close edit task modal"
                                                                            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                                                        >
                                                                            ✕
                                                                        </button>
                                                                    </div>
                                                                    <div className="space-y-4">
                                                                        <input
                                                                            value={editTaskForm.title}
                                                                            onChange={e => setEditTaskForm({ ...editTaskForm, title: e.target.value })}
                                                                            placeholder="Task title"
                                                                            className='auth-input'
                                                                        />

                                                                        <textarea
                                                                            value={editTaskForm.description}
                                                                            onChange={e => setEditTaskForm({ ...editTaskForm, description: e.target.value })}
                                                                            placeholder="Description"
                                                                            rows={2}
                                                                            className='auth-input'
                                                                        />

                                                                        <div className="grid gap-3 sm:grid-cols-3">
                                                                            <DropdownSelect
                                                                                variant="form"
                                                                                value={editTaskForm.priority}
                                                                                onChange={e => setEditTaskForm({ ...editTaskForm, priority: e.target.value as TaskPriority })}
                                                                            >
                                                                                <option value="LOW">Low</option>
                                                                                <option value="MEDIUM">Medium</option>
                                                                                <option value="HIGH">High</option>
                                                                                <option value="URGENT">Urgent</option>
                                                                            </DropdownSelect>

                                                                            <DropdownSelect
                                                                                variant="form"
                                                                                value={editTaskForm.assigneeId}
                                                                                onChange={e => setEditTaskForm({ ...editTaskForm, assigneeId: e.target.value })}
                                                                            >
                                                                                <option value="">Unassigned</option>
                                                                                {members.map(member => (
                                                                                    <option key={member.userId} value={member.userId}>
                                                                                        {member.user.name}
                                                                                    </option>
                                                                                ))}
                                                                            </DropdownSelect>

                                                                            <input
                                                                                type="date"
                                                                                value={editTaskForm.dueDate}
                                                                                onChange={e => setEditTaskForm({ ...editTaskForm, dueDate: e.target.value })}
                                                                                className={inputClass}
                                                                            />
                                                                        </div>

                                                                        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
                                                                            <button
                                                                                type="button"
                                                                                disabled={savingTask || !editTaskForm.title.trim()}
                                                                                onClick={() => saveTaskChanges(task)}
                                                                                className='main_btn relative inline-flex items-center justify-center'
                                                                            >
                                                                                {savingTask && (
                                                                                    <span
                                                                                        className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                                                                                        aria-hidden="true"
                                                                                    />
                                                                                )}
                                                                                <span className={savingTask ? 'invisible' : ''}>Save Changes</span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setEditingTaskId(null)}
                                                                                className="sub_btn"
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </article>
                                                )
                                            })
                                        )}

                                        {/* PAGINATION CONTROLS */}
                                        <div className="flex items-center justify-between rounded-2xl p-4 shadow-md dark:border-gray-800 dark:bg-gray-900">
                                            <button
                                                type="button"
                                                disabled={currentPage <= 1}
                                                onClick={() => setCurrentPage(p => p - 1)}
                                                className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                                            >
                                                ← Previous
                                            </button>

                                            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                                Page {pagination.page} of {Math.max(pagination.totalPages, 1)} ({pagination.total} total)
                                            </span>

                                            <button
                                                type="button"
                                                disabled={currentPage >= pagination.totalPages}
                                                onClick={() => setCurrentPage(p => p + 1)}
                                                className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                                            >
                                                Next →
                                            </button>
                                        </div>
                                    </section>

                                    {/* SELECTED TASK & COMMENTS SECTION */}
                                    {selectedTask && (
                                        <section
                                            className={`fixed bottom-0 right-20 z-50 flex w-[calc(100vw-2rem)] sm:w-120 flex-col rounded-t-2xl border border-b-0 border-gray-200 bg-white shadow-2xl transition-all dark:border-gray-800 dark:bg-gray-900 ${isMinimized ? 'h-auto' : 'max-h-[80vh]'
                                                }`}
                                        >

                                            <div
                                                onClick={() => setIsMinimized(prev => !prev)}
                                                className={`flex cursor-pointer bg-[#071030] text-[#c2c6dc] select-none items-center justify-between gap-2 px-4 py-3 ${isMinimized ? '' : 'border-b border-gray-100 dark:border-gray-800'
                                                    }`}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="truncate  text-sm sm:text-base font-bold dark:text-white">
                                                        {selectedTask.title}
                                                    </h3>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        aria-label={isMinimized ? 'Expand task panel' : 'Minimize task panel'}
                                                        onClick={e => {
                                                            e.stopPropagation()
                                                            setIsMinimized(prev => !prev)
                                                        }}
                                                        className="rounded-lg border px-2.5 py-1 text-xs font-bold hover:bg-[#c2c6dc] hover:text-[#071030] dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
                                                    >
                                                        {isMinimized ? '▲' : '—'}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        aria-label="Close task panel"
                                                        onClick={e => {
                                                            e.stopPropagation()
                                                            setSelectedTask(null)
                                                            setComments([])
                                                            setIsMinimized(false)
                                                        }}
                                                        className="rounded-lg border px-2.5 py-1 text-xs font-bold hover:bg-[#c2c6dc] hover:text-[#071030] dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
                                                    >
                                                        ✕
                                                    </button>
                                                </div>
                                            </div>

                                            {/* COLLAPSIBLE CONTENT */}
                                            {!isMinimized && (
                                                <>
                                                    {/* SCROLLABLE TASK DETAILS & COMMENTS */}
                                                    <div className="flex-1 bg-[#eff3fff1] overflow-y-auto p-4 sm:p-5">
                                                        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 wrap-break-word">
                                                            {selectedTask.description || 'No description provided.'}
                                                        </p>

                                                        <div className="mt-4 flex flex-wrap gap-3 text-xs text-gray-500 dark:text-gray-400">
                                                            <span>
                                                                Status:{' '}
                                                                <strong className="text-[#06d95a] dark:text-gray-200">
                                                                    {selectedTask.status}
                                                                </strong>
                                                            </span>
                                                            <span>
                                                                Priority:{' '}
                                                                <strong className="text-[#D97706] dark:text-gray-200">
                                                                    {selectedTask.priority}
                                                                </strong>
                                                            </span>
                                                            <span>
                                                                Due date:{' '}
                                                                <strong className="text-[#0284C7] dark:text-gray-200">
                                                                    {selectedTask.dueDate
                                                                        ? new Date(selectedTask.dueDate).toLocaleDateString()
                                                                        : 'No due date'}
                                                                </strong>
                                                            </span>
                                                        </div>

                                                        {/* COMMENTS */}
                                                        <div className="mt-8 border-t pt-4 dark:border-gray-800">
                                                            <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                                                                Comments ({comments.length})
                                                            </h4>

                                                            {commentsLoading ? (
                                                                <div className='flex flex-col justify-center items-center'>
                                                                    <Loader2 className="h-6 w-6 animate-spin text-[#637ef6] dark:text-blue-400" />

                                                                    <p className='text-sm font-medium'>Loading comments...</p>
                                                                </div>
                                                            ) : comments.length === 0 ? (
                                                                <p className="mt-3 text-xs text-gray-400">
                                                                    No comments yet. Start the conversation!
                                                                </p>
                                                            ) : (
                                                                <div className="mt-3 space-y-3">
                                                                    {comments.map(comment => {
                                                                        const isAuthor = comment.authorId === currentUser?.id

                                                                        return (
                                                                            <div
                                                                                key={comment.id}
                                                                                className="rounded-xl border font-bold text-lg border-[#d7e1f0b3] bg-gray-50/50 p-3 dark:border-gray-800 dark:bg-gray-800/50"
                                                                            >
                                                                                <div className="flex flex-wrap justify-between gap-2">
                                                                                    <strong className="text-xs font-bold text-gray-800 dark:text-gray-200">
                                                                                        {comment.author?.name || 'Team member'}
                                                                                    </strong>
                                                                                    <span className="flex text-[11px] text-gray-400">
                                                                                        {new Date(comment.createdAt).toLocaleString()}
                                                                                    </span>
                                                                                </div>

                                                                                {editingCommentId === comment.id ? (
                                                                                    <div
                                                                                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-md"
                                                                                        onClick={() => setEditingCommentId(null)}
                                                                                    >
                                                                                        <div
                                                                                            onClick={e => e.stopPropagation()}
                                                                                            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-5 shadow-xl sm:p-6 dark:border-gray-800 dark:bg-gray-900"
                                                                                        >
                                                                                            <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800">
                                                                                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Edit Comment</h3>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => setEditingCommentId(null)}
                                                                                                    aria-label="Close edit comment modal"
                                                                                                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                                                                                >
                                                                                                    ✕
                                                                                                </button>
                                                                                            </div>
                                                                                            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                                                                                Comment
                                                                                            </label>
                                                                                            <textarea
                                                                                                value={editedCommentContent}
                                                                                                onChange={e => setEditedCommentContent(e.target.value)}
                                                                                                className='auth-input'
                                                                                                rows={2}
                                                                                                maxLength={200}
                                                                                            />
                                                                                            <div className="mt-4 flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800 ">
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => handleUpdateComment(comment.id)}
                                                                                                    disabled={savingCommentId === comment.id || !editedCommentContent.trim()}
                                                                                                    className="main_btn relative inline-flex items-center justify-center"
                                                                                                >
                                                                                                    {savingCommentId === comment.id && (
                                                                                                        <span
                                                                                                            className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                                                                                                            aria-hidden="true"
                                                                                                        />
                                                                                                    )}
                                                                                                    <span className={savingCommentId === comment.id ? 'invisible' : ''}>Save Changes</span>
                                                                                                </button>
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={() => setEditingCommentId(null)}
                                                                                                    className="sub_btn"
                                                                                                >
                                                                                                    Cancel
                                                                                                </button>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                ) : (
                                                                                    <>
                                                                                        <p className="mt-1.5 text-xs leading-relaxed text-gray-700 dark:text-gray-300 wrap-break-word">
                                                                                            {comment.content}
                                                                                        </p>
                                                                                        <div className='flex justify-between'>
                                                                                            <CommentReactions
                                                                                                projectId={projectId!}
                                                                                                taskId={selectedTask!.id}
                                                                                                commentId={comment.id}
                                                                                                likes={comment.likes}
                                                                                                dislikes={comment.dislikes}
                                                                                                userReaction={comment.userReaction}
                                                                                            />

                                                                                            {isAuthor && (
                                                                                                <div className="mt-2 flex gap-3 text-xs">
                                                                                                    <button
                                                                                                        type="button"
                                                                                                        onClick={() => {
                                                                                                            setEditingCommentId(comment.id)
                                                                                                            setEditedCommentContent(comment.content)
                                                                                                        }}
                                                                                                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                                                                                                    >
                                                                                                        <SquarePen size={14} />
                                                                                                    </button>
                                                                                                    <button
                                                                                                        type="button"
                                                                                                        onClick={() => handleDeleteComment(comment.id)}
                                                                                                        className="font-medium text-red-600 hover:underline dark:text-red-400"
                                                                                                    >
                                                                                                        <Trash2 size={14} />
                                                                                                    </button>
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    </>
                                                                                )}
                                                                            </div>
                                                                        )
                                                                    })}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* PINNED COMMENT INPUT AT BOTTOM */}
                                                    <form
                                                        onSubmit={handleCreateComment}
                                                        className="border-t border-gray-100 bg-[#eff3fff1] p-3 sm:p-4 dark:border-gray-800 dark:bg-gray-900 space-y-2"
                                                    >
                                                        <textarea
                                                            value={commentContent}
                                                            onChange={e => setCommentContent(e.target.value)}
                                                            placeholder="Write a comment..."
                                                            maxLength={200}
                                                            required
                                                            rows={1}
                                                            className='auth-input'
                                                        />
                                                        <div>
                                                            <button
                                                                type="submit"
                                                                disabled={submittingComment || !commentContent.trim()}
                                                                className="flex main_btn justify-center items-center"
                                                            >
                                                                {submittingComment && (
                                                                    <span
                                                                        className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                                                                        aria-hidden="true"
                                                                    />
                                                                )}
                                                                <span className={submittingComment ? 'invisible' : ''}>Post Comment</span>
                                                            </button>
                                                        </div>
                                                    </form>
                                                </>
                                            )}
                                        </section>
                                    )}
                                    {!canManageTasks && (
                                        <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-500 dark:bg-gray-800/60 dark:text-gray-400">
                                            Only project owners and admins can add members. Contact a project admin if you need someone invited.
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* MEMBERS TAB */}
                            {activeTab === 'members' && (
                                <div className="space-y-6">

                                    {canManageTasks && (
                                        <section className="rounded-2xl p-6 shadow-md dark:border-gray-800 dark:bg-gray-900">
                                            <h2 className="mb-4 font-bold text-gray-900 dark:text-white">
                                                Add a Team Member
                                            </h2>
                                            <form onSubmit={handleAddMember} className="flex flex-col gap-3 sm:flex-row">
                                                <div className="relative flex-1">
                                                    <input
                                                        type="email"
                                                        value={newMemberEmail}
                                                        onChange={e => {
                                                            setNewMemberEmail(e.target.value)
                                                            setSelectedAvailableUser(null)
                                                            setAvailableUsers([])
                                                            setSearchingAvailableUsers(false)
                                                        }}
                                                        placeholder="Search by name or email..."
                                                        required
                                                        autoComplete="off"
                                                        className='auth-input w-full'
                                                        aria-label="Search users to add to this project"
                                                        aria-autocomplete="list"
                                                        aria-expanded={availableUsers.length > 0}
                                                    />
                                                    {(availableUsers.length > 0 || searchingAvailableUsers || newMemberEmail.trim().length >= 2) && !selectedAvailableUser && (
                                                        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#d7e1f0] bg-[#eff3ff] p-1.5 shadow-xl dark:border-gray-700 dark:bg-gray-900" role="listbox">
                                                            {searchingAvailableUsers && (
                                                                <p className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400" role="status">Searching users…</p>
                                                            )}
                                                            {!searchingAvailableUsers && availableUsers.length === 0 && (
                                                                <p className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">No available users found.</p>
                                                            )}
                                                            {availableUsers.map(user => (
                                                                <button
                                                                    key={user.id}
                                                                    type="button"
                                                                    role="option"
                                                                    aria-selected={false}
                                                                    onClick={() => {
                                                                        setNewMemberEmail(user.email)
                                                                        setSelectedAvailableUser(user)
                                                                        setAvailableUsers([])
                                                                        setSearchingAvailableUsers(false)
                                                                    }}
                                                                    className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-white dark:hover:bg-gray-800"
                                                                >
                                                                    <span className="text-sm font-medium text-[#071030] dark:text-white">{user.name}</span>
                                                                    <span className="text-xs text-gray-500 dark:text-gray-400">{user.email}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                <button
                                                    type="submit"
                                                    disabled={addingMember || !newMemberEmail.trim()}
                                                    className="main_btn relative inline-flex max-w-80 items-center justify-center"
                                                >
                                                    {addingMember && (
                                                        <span
                                                            className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <span className={addingMember ? 'invisible' : ''}>+ Add Member</span>
                                                </button>
                                            </form>
                                        </section>
                                    )}

                                    <section className="rounded-2xl p-6 shadow-md dark:border-gray-800 dark:bg-gray-900">
                                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <h2 className="font-bold text-gray-900 dark:text-white">
                                                    Project Members
                                                </h2>
                                                <span className="rounded-full shadow-md px-3 py-1 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                                    {members.length} {members.length === 1 ? 'member' : 'members'}
                                                </span>
                                            </div>

                                            <input
                                                type="search"
                                                value={memberSearch}
                                                onChange={e => setMemberSearch(e.target.value)}
                                                placeholder="Search members by name, email, or role..."
                                                className="auth-input max-w-100"
                                            />
                                        </div>

                                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                            {loadingMembers ? (
                                                <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-500 dark:text-gray-400" role="status">
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                    Loading project members…
                                                </div>
                                            ) : filteredMembers.map(member => {
                                                const isCurrentMember = member.userId === currentUser?.id
                                                const isMemberBusy =
                                                    updatingMemberId === member.userId ||
                                                    transferringOwnershipTo === member.userId
                                                const canChangeRole = isOwner && member.role !== 'OWNER'
                                                const canRemoveMember =
                                                    member.role !== 'OWNER' &&
                                                    (isOwner || (currentUserRole === 'ADMIN' && member.role === 'MEMBER'))
                                                const roleBadgeClass =
                                                    member.role === 'OWNER'
                                                        ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
                                                        : member.role === 'ADMIN'
                                                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                                                            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'

                                                return (
                                                    <div
                                                        key={member.id}
                                                        className="flex flex-wrap items-center justify-between gap-4 py-4"
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-md font-bold text-[#637ef6] dark:bg-blue-950/50 dark:text-blue-400">
                                                                {(member.user?.name || member.user?.email || '?').charAt(0).toUpperCase()}
                                                            </div>

                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2">
                                                                    <p className="truncate text-sm font-semibold text-gray-800 dark:text-gray-200">
                                                                        {member.user?.name || 'Unknown user'}
                                                                    </p>
                                                                    {isCurrentMember && (
                                                                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
                                                                            You
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="truncate text-xs text-gray-400">
                                                                    {member.user?.email || 'No email available'}
                                                                    {member.joinedAt && ` • Joined ${new Date(member.joinedAt).toLocaleDateString()}`}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-2.5">
                                                            {canChangeRole ? (
                                                                <DropdownSelect
                                                                    value={member.role}
                                                                    disabled={isMemberBusy || transferringOwnershipTo !== null}
                                                                    aria-label={`Role for ${member.user.name}`}
                                                                    onChange={e => handleRoleChange(member, e.target.value as ProjectRole)}
                                                                >
                                                                    <option value="ADMIN">Admin</option>
                                                                    <option value="MEMBER">Member</option>
                                                                </DropdownSelect>
                                                            ) : (
                                                                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${roleBadgeClass}`}>
                                                                    {member.role === 'OWNER'
                                                                        ? 'Owner'
                                                                        : member.role === 'ADMIN'
                                                                            ? 'Admin'
                                                                            : 'Member'}
                                                                </span>
                                                            )}

                                                            {isOwner && member.role !== 'OWNER' && (
                                                                <button
                                                                    type="button"
                                                                    disabled={isMemberBusy || transferringOwnershipTo !== null}
                                                                    onClick={() => handleTransferOwnership(member)}
                                                                    className="rounded-xl border border-purple-200 px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-50 disabled:opacity-50 dark:border-purple-900/40 dark:text-purple-300 dark:hover:bg-purple-950/40 transition"
                                                                >
                                                                    <span className="relative inline-flex items-center justify-center">
                                                                        {transferringOwnershipTo === member.userId && (
                                                                            <span className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                                                                        )}
                                                                        <span className={transferringOwnershipTo === member.userId ? 'invisible' : ''}>Make Owner</span>
                                                                    </span>
                                                                </button>
                                                            )}

                                                            {canRemoveMember && (
                                                                <button
                                                                    type="button"
                                                                    disabled={isMemberBusy || transferringOwnershipTo !== null}
                                                                    onClick={() => handleRemoveMember(member.userId)}
                                                                    className="rounded-xl border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/40 transition"
                                                                >
                                                                    <span className="relative inline-flex items-center justify-center">
                                                                        {updatingMemberId === member.userId && (
                                                                            <span className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                                                                        )}
                                                                        <span className={updatingMemberId === member.userId ? 'invisible' : ''}>Remove</span>
                                                                    </span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                )
                                            })}

                                            {!loadingMembers && filteredMembers.length === 0 && (
                                                <p className="py-6 text-center text-xs text-gray-400">
                                                    {members.length === 0
                                                        ? 'No project members found.'
                                                        : 'No members match your search.'}
                                                </p>
                                            )}
                                        </div>
                                    </section>
                                </div>
                            )}
                        </div>
                    )}
            </main >

            {/* EDIT PROJECT MODAL */}
            {
                showEditProjectModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
                        <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl dark:border dark:border-gray-800 dark:bg-gray-900">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                                    Edit Project Details
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setShowEditProjectModal(false)}
                                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                    aria-label="Close modal"
                                >
                                    ✕
                                </button>
                            </div>

                            <form onSubmit={handleSaveProject} className="mt-4 space-y-4">
                                <div>
                                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                        Project Name <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={editProjectName}
                                        onChange={e => setEditProjectName(e.target.value)}
                                        required
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                        Description
                                    </label>
                                    <textarea
                                        value={editProjectDescription}
                                        onChange={e => setEditProjectDescription(e.target.value)}
                                        rows={3}
                                        className={inputClass}
                                    />
                                </div>

                                {editProjectError && (
                                    <p className="text-xs text-red-600 dark:text-red-400">
                                        {editProjectError}
                                    </p>
                                )}

                                <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                                    <button
                                        type="button"
                                        onClick={() => setShowEditProjectModal(false)}
                                        className="rounded-xl border border-gray-200 px-4 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={savingProject || !editProjectName.trim()}
                                        className={`${buttonClass} relative inline-flex items-center justify-center`}
                                    >
                                        {savingProject && (
                                            <span className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                                        )}
                                        <span className={savingProject ? 'invisible' : ''}>Save Changes</span>
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* DELETE PROJECT CONFIRMATION MODAL */}
            {
                showDeleteProjectModal && project && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
                        <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl dark:border dark:border-gray-800 dark:bg-gray-900">
                            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                                <h3 className="text-lg font-bold text-red-600 dark:text-red-400">
                                    Delete Project
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteProjectModal(false)}
                                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="py-4 text-sm text-gray-600 dark:text-gray-300 space-y-2">
                                <p>
                                    Are you sure you want to delete <strong className="text-gray-900 dark:text-white">{project.name}</strong>?
                                </p>
                                <p className="text-xs text-red-500">
                                    This action is permanent and will delete all associated tasks, comments, and member associations.
                                </p>
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteProjectModal(false)}
                                    className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={deletingProject}
                                    onClick={handleDeleteProject}
                                    className="relative inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                    {deletingProject && (
                                        <span className="absolute h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                                    )}
                                    <span className={deletingProject ? 'invisible' : ''}>Yes, Delete Project</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    </>
}

export default ProjectDetailsPage
