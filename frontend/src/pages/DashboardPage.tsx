import { useState, useEffect, useMemo, useRef } from 'react'
import type { Project } from '../types/project'
import { getProjects, createProject } from '../services/projectService'
import { getProjectTasks } from '../services/taskService'
import type { Task, TaskPriority, TaskStatus } from '../types/task'
import { getCurrentUser, getStoredUser, setStoredUser } from '../services/authService'
import { StatusCharts, type AssignedTaskSummary } from '../components/StatusCharts'
import { AppSidebar } from '../components/AppSidebar'
import { HeaderNav } from '../components/HeaderNav'
import SummaryCard from '../components/SummaryCard';
import ProjectCard from '../components/ProjectCard'
import CreateProjectForm from '../components/CreateProjectForm'
import { Loader2, FolderOpen } from 'lucide-react'



const emptyStatusCounts = (): Record<TaskStatus, number> => ({
    TODO: 0,
    IN_PROGRESS: 0,
    REVIEW: 0,
    DONE: 0
})

const emptyPriorityCounts = (): Record<TaskPriority, number> => ({
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    URGENT: 0
})

async function getAllAssignedTasks(projectId: string, assigneeId: string): Promise<Task[]> {
    const firstPage = await getProjectTasks(projectId, { assigneeId, page: 1, limit: 100 })
    const remainingPages = await Promise.all(
        Array.from({ length: Math.max(firstPage.pagination.totalPages - 1, 0) }, (_, index) =>
            getProjectTasks(projectId, { assigneeId, page: index + 2, limit: 100 })
        )
    )

    return [firstPage.tasks, ...remainingPages.map(page => page.tasks)].flat()
}

function DashboardPage() {
    const [projects, setProjects] = useState<Project[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [assignedTaskSummaries, setAssignedTaskSummaries] = useState<AssignedTaskSummary[]>([])
    const [loadingTaskSummaries, setLoadingTaskSummaries] = useState(false)
    const [taskSummaryError, setTaskSummaryError] = useState('')
    const [currentUserId, setCurrentUserId] = useState<string | null>(() => getStoredUser()?.id ?? null)

    const [search, setSearch] = useState('')
    const [showCreateForm, setShowCreateForm] = useState(false)

    const pendingCreateRef = useRef<{
        key: string
        payload: {
            name: string
            description: string
        }
    } | null>(null)

    useEffect(() => {
        const fetchProjects = async () => {
            try {
                setError('')
                const result = await getProjects()
                setProjects(result)
            } catch (e) {
                setError('Failed to load projects.')
                console.error(e)
            } finally {
                setLoading(false)
            }
        }

        fetchProjects()
    }, [])

    const handleCreateProject = async (
        name: string,
        description: string
    ) => {
        const payload = {
            name: name.trim(),
            description: description.trim()
        };

        let pending = pendingCreateRef.current;

        if (
            !pending ||
            pending.payload.name !== payload.name ||
            pending.payload.description !== payload.description
        ) {
            pending = {
                key: crypto.randomUUID(),
                payload
            };

            pendingCreateRef.current = pending;
        }

        try {
            const result = await createProject(payload, pending.key);

            pendingCreateRef.current = null;

            setProjects(previous => [
                result.project,
                ...previous
            ]);

            setShowCreateForm(false);

        } catch (e) {
            console.error(e);
            throw e;
        }
    };

    const filteredProjects = useMemo(() => projects.filter(project =>
        project.name.toLowerCase().includes(search.toLowerCase())
    ), [projects, search])

    const recentProjects = useMemo(() => [...filteredProjects]
        .sort((a, b) => {
            const dateA = new Date(a.updatedAt || a.createdAt).getTime();
            const dateB = new Date(b.updatedAt || b.createdAt).getTime();

            return dateB - dateA;
        })
        .slice(0, 4), [filteredProjects])

    useEffect(() => {
        if (currentUserId) return

        let isCurrent = true
        getCurrentUser()
            .then(user => {
                if (!isCurrent) return
                setStoredUser(user)
                setCurrentUserId(user.id)
            })
            .catch(err => console.error('Could not load current user for task charts.', err))

        return () => { isCurrent = false }
    }, [currentUserId])

    useEffect(() => {
        let isCurrent = true

        const loadAssignedTaskSummaries = async () => {
            if (!currentUserId || filteredProjects.length === 0) {
                setAssignedTaskSummaries([])
                setTaskSummaryError('')
                setLoadingTaskSummaries(false)
                return
            }

            setLoadingTaskSummaries(true)
            setTaskSummaryError('')

            try {
                const summaries = await Promise.all(filteredProjects.map(async project => {
                    const assignedTasks = await getAllAssignedTasks(project.id, currentUserId)
                    const counts = emptyStatusCounts()
                    const priorityCounts = emptyPriorityCounts()
                    const completedByPriority = emptyPriorityCounts()
                    assignedTasks.forEach(task => {
                        counts[task.status] += 1
                        priorityCounts[task.priority] += 1
                        if (task.status === 'DONE') completedByPriority[task.priority] += 1
                    })

                    return {
                        projectId: project.id,
                        projectName: project.name,
                        counts,
                        priorityCounts,
                        completedByPriority,
                        total: assignedTasks.length
                    }
                }))

                if (isCurrent) setAssignedTaskSummaries(summaries)
            } catch (err) {
                console.error(err)
                if (isCurrent) {
                    setTaskSummaryError('Could not load assigned task statuses.')
                    setAssignedTaskSummaries([])
                }
            } finally {
                if (isCurrent) setLoadingTaskSummaries(false)
            }
        }

        loadAssignedTaskSummaries()
        return () => { isCurrent = false }
    }, [currentUserId, filteredProjects])


    return (
        <div className="min-h-screen bg-[#edf1fa] text-[#001568] dark:bg-gray-950 flex transition-colors relative ">
            <AppSidebar />
            {/* MAIN CONTENT */}
            <main className="min-w-0 flex-1 flex flex-col md:ml-64">

                <HeaderNav
                    searchQuery={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search..."
                    searchSuggestions={projects.map(project => ({
                        id: project.id,
                        label: project.name,
                        description: project.description
                    }))}
                />
                {showCreateForm && (
                    <CreateProjectForm
                        onSubmit={handleCreateProject}
                        onClose={() => setShowCreateForm(false)}
                    />
                )}

                {/* DASHBOARD CONTENT */}
                <div className="p-5 sm:p-8 space-y-7">

                    {/* PAGE TITLE */}
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="text-sm text-gray-500">
                                Dashboard / Overview
                            </p>

                            <h1 className="mt-2 text-3xl font-bold text-[#001568]">
                                Project Dashboard
                            </h1>

                            <p className="mt-1 text-sm text-gray-500">
                                Manage and track all your projects in one place.
                            </p>
                        </div>

                        <button
                            onClick={() => setShowCreateForm(true)}
                            className="w-full sm:w-auto text-center rounded-xl bg-[#071030] px-5 py-2.5 sm:py-3 text-sm font-semibold text-[#f4f2f2] shadow transition hover:bg-[#071030cb] active:scale-95 shrink-0"
                        >
                            + Create Project
                        </button>
                    </div>

                    {/* ERROR */}
                    {error && (
                        <div className="error">
                            {error}
                        </div>
                    )}

                    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">

                        <SummaryCard
                            label="Total Projects"
                            value={projects.length}
                            description="All your projects"
                        />
                        <SummaryCard
                            label="Projects Found"
                            value={filteredProjects.length}
                            description="Based on your search"
                        />
                        <SummaryCard
                            label="Workspace"
                            value="PlanWithMe"
                            description="Your project management space"
                        />
                    </section>

                    <StatusCharts
                        assignedTaskSummaries={assignedTaskSummaries}
                        loading={loading || loadingTaskSummaries}
                        error={taskSummaryError}
                        hasProjects={filteredProjects.length > 0}
                    />

                    {/* PROJECTS */}
                    <section className="space-y-5">

                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">
                                    Recent
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    projects
                                </p>
                            </div>

                            <span className="rounded-full bg-[#99alaf] dark:border-gray-800 shadow px-4 py-2 text-sm text-[#071030]">
                                {recentProjects.length} recent projects
                            </span>
                        </div>

                        {loading ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl  p-10 text-center text-[#071030] dark:bg-slate-800/40 dark:text-slate-300">
                                <Loader2 className="h-6 w-6 animate-spin text-[#637ef6] dark:text-blue-400" />
                                <p className="text-sm font-medium">Loading projects...</p>
                            </div>
                        ) : recentProjects.length === 0 ? (
                            <div className="rounded-2xl p-10 text-center shadow-sm justify-center items-center">
                                <div className="mb-3 flex justify-center text-[#637ef6] dark:text-blue-400">
                                    <FolderOpen className="h-10 w-10" strokeWidth={1.5} />
                                </div>

                                <h3 className="font-semibold text-gray-800">
                                    {search
                                        ? 'No matching projects'
                                        : 'No projects yet'}
                                </h3>

                                <p className="mt-2 text-sm text-gray-500">
                                    {search
                                        ? 'Try another search.'
                                        : 'Create your first project to get started.'}
                                </p>

                                {!search && (

                                    <button
                                        onClick={() => setShowCreateForm(true)}
                                        className=" flex-center text-center rounded-xl bg-[#071030] mt-2 px-15 py-3 sm:py-3 text-sm font-semibold text-[#f4f2f2] shadow transition hover:bg-[#071030cb] active:scale-95 shrink-0"
                                    >
                                        + Create Your First Project
                                    </button>
                                )}
                            </div>
                        ) : (<div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-5">
                            {recentProjects.map((project, index) => (
                                <ProjectCard
                                    key={project.id}
                                    project={project}
                                    index={index}
                                />
                            ))}
                        </div>)}
                    </section>

                </div>
            </main>
        </div>
    )
}

export default DashboardPage
