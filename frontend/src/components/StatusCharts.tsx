import { useState } from 'react'
import { ChartNoAxesColumnIncreasing, ChartPie, Loader2 } from 'lucide-react'
import type { TaskStatus } from '../types/task'

export type AssignedTaskSummary = {
    projectId: string
    projectName: string
    counts: Record<TaskStatus, number>
    total: number
}

interface StatusChartsProps {
    assignedTaskSummaries: AssignedTaskSummary[]
    loading: boolean
    error: string
    hasProjects: boolean
}

const emptyStatusCounts = (): Record<TaskStatus, number> => ({
    TODO: 0,
    IN_PROGRESS: 0,
    REVIEW: 0,
    DONE: 0
})

const taskStatuses: { value: TaskStatus; label: string; color: string }[] = [
    { value: 'TODO', label: 'To do', color: '#94a3b8' },
    { value: 'IN_PROGRESS', label: 'In progress', color: '#3b82f6' },
    { value: 'REVIEW', label: 'Review', color: '#f59e0b' },
    { value: 'DONE', label: 'Done', color: '#10b981' }
]

export function StatusCharts({ assignedTaskSummaries, loading, error, hasProjects }: StatusChartsProps) {
    const [hoveredChartProjectId, setHoveredChartProjectId] = useState<string | null>(null)
    const totalAssignedTasks = assignedTaskSummaries.reduce((total, project) => total + project.total, 0)
    const statusTotals = assignedTaskSummaries.reduce((totals, project) => {
        taskStatuses.forEach(status => { totals[status.value] += project.counts[status.value] })
        return totals
    }, emptyStatusCounts())
    const maxProjectStatusCount = Math.max(
        ...assignedTaskSummaries.flatMap(project => taskStatuses.map(status => project.counts[status.value])),
        0
    )
    const barChartMax = Math.max(4, Math.ceil(maxProjectStatusCount / 4) * 4)
    const barChartTop = 38
    const barChartHeight = 180
    const barChartBottom = barChartTop + barChartHeight
    const barChartLeft = 38
    const barChartStep = 112
    const barWidth = 12
    const barGap = 5
    const barGroupWidth = taskStatuses.length * barWidth + (taskStatuses.length - 1) * barGap
    const barChartWidth = barChartLeft + assignedTaskSummaries.length * barChartStep + 12

    return (
        <>
            {/* ASSIGNED TASK STATUS CHARTS */}
            <section className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2 className="flex items-center gap-2 text-xl font-bold text-[#001568] dark:text-white">
                            <ChartNoAxesColumnIncreasing className="h-5 w-5 text-[#637ef6]" />
                            Your tasks across all projects
                        </h2>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                            Assigned task counts and status across all your projects.
                        </p>
                    </div>
                    <span className="rounded-full px-4 py-2 text-sm font-semibold text-[#071030] shadow-sm dark:bg-gray-900 dark:text-gray-200">
                        {totalAssignedTasks} assigned tasks
                    </span>
                </div>

                {
                    loading ? (
                        <div className="flex items-center justify-center gap-3 rounded-2xl p-10 text-sm font-medium text-gray-500 shadow-sm dark:bg-gray-900 dark:text-gray-400">
                            <Loader2 className="h-5 w-5 animate-spin text-[#637ef6]" />
                            Loading task charts...
                        </div>
                    ) : error ? (
                        <p className="rounded-2xl bg-white/70 p-6 text-sm text-red-600 shadow-sm dark:bg-gray-900 dark:text-red-400">
                            {error}
                        </p>
                    ) : !hasProjects ? (
                        <p className="rounded-2xl p-6 text-sm text-gray-500 shadow-sm dark:bg-gray-900 dark:text-gray-400">
                            Your task charts will appear when you have projects.
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
                            <div className="rounded-2xl p-5 shadow-sm sm:p-6 xl:col-span-3 dark:bg-gray-900">
                                <div className="mb-6 flex items-center gap-2">
                                    <ChartNoAxesColumnIncreasing className="h-5 w-5 text-[#637ef6] dark:text-blue-400" />
                                    <h3 className="font-bold text-gray-900 dark:text-white">Assigned tasks by project</h3>
                                </div>

                                {assignedTaskSummaries.every(project => project.total === 0) ? (
                                    <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                                        No tasks are assigned to you in these projects yet.
                                    </p>
                                ) : (
                                    <>
                                        <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2">
                                            {taskStatuses.map(status => (
                                                <span key={status.value} className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                                                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: status.color }} />
                                                    {status.label}
                                                </span>
                                            ))}
                                        </div>
                                        <div className="overflow-x-auto">
                                            <svg
                                                viewBox={`0 0 ${barChartWidth} 250`}
                                                className="h-64 w-full"
                                                style={{ minWidth: `${Math.max(barChartWidth, 520)}px` }}
                                                role="img"
                                                aria-label="Grouped bar chart of assigned task statuses by project"
                                            >
                                                {[0, 1, 2, 3, 4].map(tick => {
                                                    const value = barChartMax * tick / 4
                                                    const y = barChartBottom - barChartHeight * tick / 4
                                                    return (
                                                        <g key={tick}>
                                                            <line x1={barChartLeft} x2={barChartWidth - 8} y1={y} y2={y} stroke="currentColor" className="text-gray-200 dark:text-gray-700" strokeWidth="1" />
                                                            <text x={barChartLeft - 9} y={y + 4} textAnchor="end" className="fill-gray-500 dark:fill-gray-400" fontSize="11">{value}</text>
                                                        </g>
                                                    )
                                                })}
                                                {assignedTaskSummaries.map((project, projectIndex) => {
                                                    const centerX = barChartLeft + projectIndex * barChartStep + barChartStep / 2
                                                    const startX = centerX - barGroupWidth / 2
                                                    const tooltipWidth = Math.min(190, Math.max(70, project.projectName.length * 7 + 18))
                                                    const tooltipX = Math.max(barChartLeft, Math.min(centerX - tooltipWidth / 2, barChartWidth - tooltipWidth - 8))
                                                    const isHovered = hoveredChartProjectId === project.projectId

                                                    return (
                                                        <g
                                                            key={project.projectId}
                                                            tabIndex={0}
                                                            role="group"
                                                            aria-label={`${project.projectName}: ${taskStatuses.map(status => `${project.counts[status.value]} ${status.label}`).join(', ')}`}
                                                            onMouseEnter={() => setHoveredChartProjectId(project.projectId)}
                                                            onMouseLeave={() => setHoveredChartProjectId(null)}
                                                            onFocus={() => setHoveredChartProjectId(project.projectId)}
                                                            onBlur={() => setHoveredChartProjectId(null)}
                                                        >
                                                            {isHovered && (
                                                                <g pointerEvents="none">
                                                                    <rect x={tooltipX} y="3" width={tooltipWidth} height="25" rx="6" fill="#071030" />
                                                                    <text x={tooltipX + tooltipWidth / 2} y="20" textAnchor="middle" fill="white" fontSize="11" fontWeight="600">
                                                                        {project.projectName.length > 24 ? `${project.projectName.slice(0, 21)}…` : project.projectName}
                                                                    </text>
                                                                </g>
                                                            )}
                                                            {taskStatuses.map((status, statusIndex) => {
                                                                const count = project.counts[status.value]
                                                                const height = count / barChartMax * barChartHeight
                                                                const x = startX + statusIndex * (barWidth + barGap)
                                                                const y = barChartBottom - height
                                                                return (
                                                                    <rect
                                                                        key={status.value}
                                                                        x={x}
                                                                        y={y}
                                                                        width={barWidth}
                                                                        height={Math.max(height, count > 0 ? 2 : 0)}
                                                                        rx="2"
                                                                        fill={status.color}
                                                                        opacity={isHovered ? 1 : 0.9}
                                                                    >
                                                                        <title>{`${project.projectName} · ${status.label}: ${count}`}</title>
                                                                    </rect>
                                                                )
                                                            })}
                                                        </g>
                                                    )
                                                })}
                                                <line x1={barChartLeft} x2={barChartWidth - 8} y1={barChartBottom} y2={barChartBottom} stroke="currentColor" className="text-gray-500 dark:text-gray-400" strokeWidth="1.5" />
                                            </svg>
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="rounded-2xl p-5 shadow-sm sm:p-6 xl:col-span-2 dark:bg-gray-900">
                                <div className="mb-5 flex items-center gap-2">
                                    <ChartPie className="h-5 w-5 text-[#637ef6] dark:text-blue-400" />
                                    <h3 className="font-bold text-gray-900 dark:text-white">Status breakdown</h3>
                                </div>

                                {totalAssignedTasks === 0 ? (
                                    <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                                        No assigned tasks to show.
                                    </p>
                                ) : (
                                    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
                                        <div className="relative h-40 w-40 shrink-0">
                                            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label="Pie chart of your assigned task statuses">
                                                <circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" className="text-gray-100 dark:text-gray-800" strokeWidth="20" />
                                                {(() => {
                                                    const circumference = 2 * Math.PI * 44
                                                    let offset = 0
                                                    return taskStatuses.map(status => {
                                                        const count = statusTotals[status.value]
                                                        const length = count / totalAssignedTasks * circumference
                                                        const circle = count > 0 ? (
                                                            <circle
                                                                key={status.value}
                                                                cx="60"
                                                                cy="60"
                                                                r="44"
                                                                fill="none"
                                                                stroke={status.color}
                                                                strokeWidth="20"
                                                                strokeDasharray={`${length} ${circumference - length}`}
                                                                strokeDashoffset={-offset}
                                                            />
                                                        ) : null
                                                        offset += length
                                                        return circle
                                                    })
                                                })()}
                                            </svg>
                                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                                <span className="text-2xl font-bold text-gray-900 dark:text-white">{totalAssignedTasks}</span>
                                                <span className="text-[11px] text-gray-500 dark:text-gray-400">tasks</span>
                                            </div>
                                        </div>
                                        <div className="grid w-full grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-1 sm:w-auto">
                                            {taskStatuses.map(status => (
                                                <div key={status.value} className="flex items-center justify-between gap-3 text-sm">
                                                    <span className="inline-flex items-center gap-2 text-gray-600 dark:text-gray-300">
                                                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} />
                                                        {status.label}
                                                    </span>
                                                    <strong className="text-gray-900 dark:text-white">{statusTotals[status.value]}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                }
            </section>
        </>
    );
}
