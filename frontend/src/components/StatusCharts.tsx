import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ChartNoAxesColumnIncreasing, ChartPie, Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import type { TaskPriority, TaskStatus } from '../types/task'

export type AssignedTaskSummary = {
    projectId: string
    projectName: string
    counts: Record<TaskStatus, number>
    priorityCounts: Record<TaskPriority, number>
    completedByPriority: Record<TaskPriority, number>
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
    const [chartZoom, setChartZoom] = useState(1)
    const [chartOffset, setChartOffset] = useState({ x: 0, y: 0 })
    const chartSvgRef = useRef<SVGSVGElement>(null)
    const dragRef = useRef<{ pointerX: number; pointerY: number; offsetX: number; offsetY: number } | null>(null)
    const totalAssignedTasks = assignedTaskSummaries.reduce((total, project) => total + project.total, 0)
    const statusTotals = assignedTaskSummaries.reduce((totals, project) => {
        taskStatuses.forEach(status => { totals[status.value] += project.counts[status.value] })
        return totals
    }, emptyStatusCounts())
    const barChartMax = 100
    const barChartTop = 38
    const barChartHeight = 180
    const barChartBottom = barChartTop + barChartHeight
    const barChartLeft = 38
    const barChartWidth = 760
    const barChartViewHeight = 250
    const barChartRight = 8
    const barChartStep = (barChartWidth - barChartLeft - barChartRight) / Math.max(assignedTaskSummaries.length, 1)
    const barGroupWidth = Math.min(64, barChartStep * 0.55)
    const barWidth = barGroupWidth

    const clampOffset = (value: number, viewSize: number, contentSize: number) =>
        Math.max(Math.min(0, contentSize - viewSize), Math.min(Math.max(0, contentSize - viewSize), value))

    const zoomTo = useCallback((nextZoom: number, anchorX = 0.5, anchorY = 0.5) => {
        const zoom = Math.max(0.75, Math.min(4, nextZoom))
        const currentWidth = barChartWidth / chartZoom
        const currentHeight = barChartViewHeight / chartZoom
        const nextWidth = barChartWidth / zoom
        const nextHeight = barChartViewHeight / zoom
        const worldX = chartOffset.x + anchorX * currentWidth
        const worldY = chartOffset.y + anchorY * currentHeight

        setChartOffset({
            x: clampOffset(worldX - anchorX * nextWidth, nextWidth, barChartWidth),
            y: clampOffset(worldY - anchorY * nextHeight, nextHeight, barChartViewHeight)
        })
        setChartZoom(zoom)
    }, [chartZoom, chartOffset, barChartWidth, barChartViewHeight])

    const handleChartWheel = useCallback((event: WheelEvent) => {
        event.preventDefault()
        event.stopPropagation()
        const svg = chartSvgRef.current
        if (!svg) return
        const bounds = svg.getBoundingClientRect()
        const anchorX = (event.clientX - bounds.left) / bounds.width
        const anchorY = (event.clientY - bounds.top) / bounds.height
        zoomTo(chartZoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15), anchorX, anchorY)
    }, [chartZoom, zoomTo])

    useEffect(() => {
        const svg = chartSvgRef.current
        if (!svg) return

        svg.addEventListener('wheel', handleChartWheel, { passive: false })
        return () => svg.removeEventListener('wheel', handleChartWheel)
    }, [handleChartWheel])

    const handleChartPointerDown = (event: PointerEvent<SVGSVGElement>) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        dragRef.current = {
            pointerX: event.clientX,
            pointerY: event.clientY,
            offsetX: chartOffset.x,
            offsetY: chartOffset.y
        }
    }

    const handleChartPointerMove = (event: PointerEvent<SVGSVGElement>) => {
        const drag = dragRef.current
        const svg = chartSvgRef.current
        if (!drag || !svg) return

        const bounds = svg.getBoundingClientRect()
        const viewWidth = barChartWidth / chartZoom
        const viewHeight = barChartViewHeight / chartZoom
        setChartOffset({
            x: clampOffset(drag.offsetX - (event.clientX - drag.pointerX) * viewWidth / bounds.width, viewWidth, barChartWidth),
            y: clampOffset(drag.offsetY - (event.clientY - drag.pointerY) * viewHeight / bounds.height, viewHeight, barChartViewHeight)
        })
    }

    const stopChartPan = () => { dragRef.current = null }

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
                                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <ChartNoAxesColumnIncreasing className="h-5 w-5 text-[#637ef6] dark:text-blue-400" />
                                        <h3 className="font-bold dark:text-white">Task status distribution</h3>
                                    </div>
                                    <div className="flex items-center gap-1 rounded-lg border border-gray-200 p-1 dark:border-gray-700">
                                        <button
                                            type="button"
                                            onClick={() => zoomTo(chartZoom / 1.25)}
                                            disabled={chartZoom <= 0.75}
                                            aria-label="Zoom out of bar chart"
                                            title="Zoom out"
                                            className="rounded-md p-1.5 text-gray-600 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-800"
                                        >
                                            <ZoomOut size={16} />
                                        </button>
                                        <span className="min-w-11 text-center text-xs font-medium text-gray-500 dark:text-gray-400">
                                            {Math.round(chartZoom * 100)}%
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => zoomTo(chartZoom * 1.25)}
                                            disabled={chartZoom >= 4}
                                            aria-label="Zoom in on bar chart"
                                            title="Zoom in"
                                            className="rounded-md p-1.5 text-gray-600 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-800"
                                        >
                                            <ZoomIn size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setChartZoom(1)
                                                setChartOffset({ x: 0, y: 0 })
                                            }}
                                            disabled={chartZoom === 1 && chartOffset.x === 0 && chartOffset.y === 0}
                                            aria-label="Reset bar chart zoom and position"
                                            title="Reset zoom"
                                            className="rounded-md p-1.5 text-gray-600 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-gray-300 dark:hover:bg-gray-800"
                                        >
                                            <RotateCcw size={15} />
                                        </button>
                                    </div>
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
                                        <svg
                                            ref={chartSvgRef}
                                            viewBox={`${chartOffset.x} ${chartOffset.y} ${barChartWidth / chartZoom} ${barChartViewHeight / chartZoom}`}
                                            className="block h-auto w-full cursor-grab touch-none select-none active:cursor-grabbing"
                                            role="img"
                                            aria-label="Stacked bar chart of task status distribution by project"
                                            onPointerDown={handleChartPointerDown}
                                            onPointerMove={handleChartPointerMove}
                                            onPointerUp={stopChartPan}
                                            onPointerCancel={stopChartPan}
                                            onLostPointerCapture={stopChartPan}
                                        >
                                            {[0, 1, 2, 3, 4].map(tick => {
                                                const value = barChartMax * tick / 4
                                                const y = barChartBottom - barChartHeight * tick / 4
                                                return (
                                                    <g key={tick}>
                                                        <line x1={barChartLeft} x2={barChartWidth - 8} y1={y} y2={y} stroke="currentColor" className="text-gray-200 dark:text-gray-700" strokeWidth="1" />
                                                        <text x={barChartLeft - 9} y={y + 4} textAnchor="end" className="fill-gray-500 dark:fill-gray-400" fontSize="11">{value}%</text>
                                                    </g>
                                                )
                                            })}
                                            {assignedTaskSummaries.map((project, projectIndex) => {
                                                const centerX = barChartLeft + (projectIndex + 0.5) * barChartStep
                                                const startX = centerX - barGroupWidth / 2
                                                const tooltipWidth = Math.min(190, Math.max(70, project.projectName.length * 7 + 18))
                                                const viewWidth = barChartWidth / chartZoom
                                                const tooltipX = Math.max(chartOffset.x, Math.min(centerX - tooltipWidth / 2, chartOffset.x + viewWidth - tooltipWidth))
                                                const isHovered = hoveredChartProjectId === project.projectId

                                                return (
                                                    <g
                                                        key={project.projectId}
                                                        tabIndex={0}
                                                        role="group"
                                                        aria-label={`${project.projectName}: ${taskStatuses.map(status => {
                                                            const count = project.counts[status.value]
                                                            const share = project.total > 0 ? Math.round(count / project.total * 100) : 0
                                                            return `${status.label} ${count} task${count === 1 ? '' : 's'} (${share}%)`
                                                        }).join(', ')}`}
                                                        onMouseEnter={() => setHoveredChartProjectId(project.projectId)}
                                                        onMouseLeave={() => setHoveredChartProjectId(null)}
                                                        onFocus={() => setHoveredChartProjectId(project.projectId)}
                                                        onBlur={() => setHoveredChartProjectId(null)}
                                                    >
                                                        {isHovered && (
                                                            <g pointerEvents="none">
                                                                <rect x={tooltipX} y={chartOffset.y + 3} width={tooltipWidth} height="25" rx="6" fill="#071030" />
                                                                <text x={tooltipX + tooltipWidth / 2} y={chartOffset.y + 20} textAnchor="middle" fill="white" fontSize="11" fontWeight="600">
                                                                    {project.projectName.length > 24 ? `${project.projectName.slice(0, 21)}…` : project.projectName}
                                                                </text>
                                                            </g>
                                                        )}
                                                        {(() => {
                                                            let accumulatedPercent = 0
                                                            return taskStatuses.map(status => {
                                                                const count = project.counts[status.value]
                                                                const sharePercent = project.total > 0 ? count / project.total * 100 : 0
                                                                const height = sharePercent / barChartMax * barChartHeight
                                                                const y = barChartBottom - ((accumulatedPercent + sharePercent) / barChartMax * barChartHeight)
                                                                accumulatedPercent += sharePercent
                                                                return (
                                                                    <rect
                                                                        key={status.value}
                                                                        x={startX}
                                                                        y={y}
                                                                        width={barWidth}
                                                                        height={height}
                                                                        fill={status.color}
                                                                        opacity={isHovered ? 1 : 0.92}
                                                                    >
                                                                        <title>{`${project.projectName} · ${status.label}: ${count} task${count === 1 ? '' : 's'} (${Math.round(sharePercent)}%)`}</title>
                                                                    </rect>
                                                                )
                                                            })
                                                        })()}

                                                    </g>
                                                )
                                            })}
                                            <line x1={barChartLeft} x2={barChartWidth - 8} y1={barChartBottom} y2={barChartBottom} stroke="currentColor" className="text-gray-500 dark:text-gray-400" strokeWidth="1.5" />
                                        </svg>
                                    </>
                                )}
                            </div>

                            <div className="rounded-2xl p-5 shadow-sm sm:p-6 xl:col-span-2 dark:bg-gray-900">
                                <div className="mb-5 flex items-center gap-2">
                                    <ChartPie className="h-5 w-5 text-[#637ef6] dark:text-blue-400" />
                                    <h3 className="font-bold dark:text-white">Status breakdown</h3>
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
