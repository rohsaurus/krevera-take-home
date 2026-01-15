import React, {
    useState,
    useMemo,
    useEffect,
    useRef,
    useCallback,
} from "react";
import { SingleMachineChart } from "./charts/SingleMachineChart";
import { CombinedChart } from "./charts/CombinedChart";

interface DataItem {
    machine_id: string;
    timestamp: number | string;
    full_data?: Record<string, number | null | undefined>;
}

interface DashboardProps {
    data: DataItem[];
    datasetName: string;
    onBack: () => void;
}

const COLORS = [
    "#2563eb",
    "#dc2626",
    "#16a34a",
    "#d97706",
    "#9333ea",
    "#0891b2",
    "#db2777",
];

export const Dashboard: React.FC<DashboardProps> = ({
    data,
    datasetName,
    onBack,
}) => {
    // State
    const [viewMode, setViewMode] = useState<"combined" | "individual">(
        "combined",
    );
    const [visibleMachines, setVisibleMachines] = useState<Set<string>>(
        new Set(),
    );
    const [selectedVariable, setSelectedVariable] = useState<string>("");
    const [lineType, setLineType] = useState<"monotone" | "linear" | "step">(
        "monotone",
    );
    const [showDots, setShowDots] = useState<boolean>(false);

    // Combined View specific state
    const [combinedZoomDomain, setCombinedZoomDomain] = useState<
        [number, number] | null
    >(null);
    const combinedTimeoutRef = useRef<number | null>(null);

    // Data discovery step
    const { machineIds, availableVariables } = useMemo(() => {
        const machines = new Set<string>();
        const variables = new Set<string>();

        if (data && data.length > 0) {
            // Check sample records to discover variables
            const sample = data.slice(0, 500);
            sample.forEach((item) => {
                if (item.machine_id) machines.add(item.machine_id);
                if (item.full_data) {
                    Object.entries(item.full_data).forEach(([key, val]) => {
                        if (typeof val === "number") {
                            variables.add(key);
                        }
                    });
                }
            });
        }
        return {
            machineIds: Array.from(machines).sort(),
            availableVariables: Array.from(variables).sort(),
        };
    }, [data]);

    // Defaults
    useEffect(() => {
        if (availableVariables.length > 0 && !selectedVariable) {
            setSelectedVariable(availableVariables[0]);
        }
    }, [availableVariables, selectedVariable]);

    useEffect(() => {
        if (machineIds.length > 0 && visibleMachines.size === 0) {
            setVisibleMachines(new Set(machineIds));
        }
    }, [machineIds, visibleMachines.size]);

    // Data organization step, sorting by machine
    const machineDataMap = useMemo(() => {
        const map = new Map<string, { timestamp: number; value: number }[]>();
        machineIds.forEach((id) => map.set(id, []));

        data.forEach((item) => {
            const mId = item.machine_id;
            const val = item.full_data?.[selectedVariable];
            let ts = Number(item.timestamp);

            // Normalize seconds to milliseconds if needed and then converting from epoch time to human readable format
            if (ts < 10000000000) {
                ts *= 1000;
            }

            if (mId && typeof val === "number" && !isNaN(ts)) {
                map.get(mId)?.push({ timestamp: ts, value: val });
            }
        });

        return map;
    }, [data, machineIds, selectedVariable]);

    // Combined chart data preparation
    const combinedChartData = useMemo(() => {
        if (viewMode !== "combined") return [];

        const timestampMap = new Map<number, Record<string, number>>();
        machineIds.forEach((mId) => {
            if (!visibleMachines.has(mId)) return;
            const points = machineDataMap.get(mId) || [];
            points.forEach((p) => {
                if (!timestampMap.has(p.timestamp)) {
                    timestampMap.set(p.timestamp, { timestamp: p.timestamp });
                }
                timestampMap.get(p.timestamp)[mId] = p.value;
            });
        });

        return Array.from(timestampMap.values()).sort(
            (a, b) => a.timestamp - b.timestamp,
        );
    }, [machineDataMap, machineIds, visibleMachines, viewMode]);

    // Helper functions
    const getColor = useCallback(
        (index: number) => COLORS[index % COLORS.length],
        [],
    );

    const formatXAxis = useCallback((tick: number | string) => {
        const d = new Date(Number(tick));
        if (isNaN(d.getTime())) return String(tick);
        // Include month and day to handle multi-day/month datasets
        return d.toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    }, []);

    const formatTooltipLabel = useCallback((label: number | string) => {
        const d = new Date(Number(label));
        if (isNaN(d.getTime())) return String(label);
        return d.toLocaleString();
    }, []);

    const toggleMachine = (id: string) => {
        const next = new Set(visibleMachines);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setVisibleMachines(next);
    };

    const toggleAllMachines = () => {
        if (visibleMachines.size === machineIds.length)
            setVisibleMachines(new Set());
        else setVisibleMachines(new Set(machineIds));
    };

    const handleCombinedBrushChange = useCallback(
        (obj: { startIndex?: number; endIndex?: number }) => {
            if (combinedTimeoutRef.current)
                clearTimeout(combinedTimeoutRef.current);
            combinedTimeoutRef.current = window.setTimeout(() => {
                if (
                    obj &&
                    obj.startIndex !== undefined &&
                    obj.endIndex !== undefined
                ) {
                    const start = combinedChartData[obj.startIndex]?.timestamp;
                    const end = combinedChartData[obj.endIndex]?.timestamp;
                    if (start !== undefined && end !== undefined) {
                        setCombinedZoomDomain([start, end]);
                    }
                }
            }, 100);
        },
        [combinedChartData],
    );

    return (
        <div className="min-h-screen flex flex-col h-screen bg-gray-50">
            {/* Navbar */}
            <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between shadow-sm flex-shrink-0 z-10">
                <div className="flex items-center space-x-4">
                    <button
                        onClick={onBack}
                        className="text-gray-500 hover:text-gray-800 font-medium flex items-center transition-colors"
                    >
                        <span className="mr-1">←</span> Back
                    </button>
                    <div className="h-6 w-px bg-gray-300"></div>
                    <h2 className="text-xl font-bold text-gray-800">
                        {datasetName}
                    </h2>
                </div>

                <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                        <label className="text-sm font-medium text-gray-600">
                            Plotting:
                        </label>
                        <select
                            className="border border-gray-300 rounded-lg p-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                            value={selectedVariable}
                            onChange={(e) =>
                                setSelectedVariable(e.target.value)
                            }
                        >
                            {availableVariables.map((v) => (
                                <option key={v} value={v}>
                                    {v}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center space-x-2">
                        <label className="text-sm font-medium text-gray-600">
                            Style:
                        </label>
                        <select
                            className="border border-gray-300 rounded-lg p-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                            value={lineType}
                            onChange={(e) => setLineType(e.target.value as any)}
                        >
                            <option value="monotone">Smooth</option>
                            <option value="linear">Sharp</option>
                            <option value="step">Step</option>
                        </select>
                    </div>

                    <label className="flex items-center space-x-1 text-sm font-medium text-gray-600 cursor-pointer">
                        <input
                            type="checkbox"
                            className="rounded text-blue-600 h-4 w-4 border-gray-300"
                            checked={showDots}
                            onChange={(e) => setShowDots(e.target.checked)}
                        />
                        <span>Dots</span>
                    </label>

                    <div className="bg-gray-100 p-1 rounded-lg flex ml-2">
                        <button
                            onClick={() => setViewMode("combined")}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${viewMode === "combined" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500"}`}
                        >
                            Combined
                        </button>
                        <button
                            onClick={() => setViewMode("individual")}
                            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${viewMode === "individual" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500"}`}
                        >
                            Individual
                        </button>
                    </div>
                </div>
            </header>

            <div className="flex-1 p-6 flex gap-6 overflow-hidden">
                <aside className="w-64 flex-shrink-0 bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col h-full overflow-hidden">
                    <div className="flex items-center justify-between mb-4 flex-shrink-0">
                        <h3 className="font-bold text-gray-700 uppercase text-xs tracking-widest">
                            Machines
                        </h3>
                        <button
                            onClick={toggleAllMachines}
                            className="text-xs text-blue-600 hover:underline"
                        >
                            {visibleMachines.size === machineIds.length
                                ? "Hide All"
                                : "Show All"}
                        </button>
                    </div>
                    <div className="space-y-1 overflow-y-auto pr-2 flex-1">
                        {machineIds.map((id, idx) => (
                            <label
                                key={id}
                                className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded-lg cursor-pointer transition-colors"
                            >
                                <input
                                    type="checkbox"
                                    className="rounded text-blue-600 h-4 w-4 border-gray-300"
                                    checked={visibleMachines.has(id)}
                                    onChange={() => toggleMachine(id)}
                                />
                                <span
                                    className="flex-1 text-sm font-medium text-gray-700 truncate"
                                    title={id}
                                >
                                    {id}
                                </span>
                                <div
                                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                    style={{ backgroundColor: getColor(idx) }}
                                ></div>
                            </label>
                        ))}
                    </div>
                </aside>

                {/*Main dashbaord area*/}
                <main className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col overflow-y-auto">
                    {visibleMachines.size === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400">
                            <p className="text-lg">No machines selected</p>
                            <p className="text-sm">
                                Pick at least one machine from the sidebar to
                                see charts.
                            </p>
                        </div>
                    ) : !selectedVariable ? (
                        <div className="h-full flex items-center justify-center text-gray-400 font-medium">
                            Loading variables...
                        </div>
                    ) : (
                        <>
                            {viewMode === "combined" && (
                                <CombinedChart
                                    data={combinedChartData}
                                    machineIds={machineIds}
                                    visibleMachines={visibleMachines}
                                    selectedVariable={selectedVariable}
                                    lineType={lineType}
                                    showDots={showDots}
                                    zoomDomain={combinedZoomDomain}
                                    handleBrushChange={
                                        handleCombinedBrushChange
                                    }
                                    formatXAxis={formatXAxis}
                                    formatTooltipLabel={formatTooltipLabel}
                                    getColor={getColor}
                                />
                            )}

                            {viewMode === "individual" && (
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 pb-4">
                                    {machineIds.map((id, idx) => {
                                        if (!visibleMachines.has(id))
                                            return null;
                                        return (
                                            <SingleMachineChart
                                                key={id}
                                                id={id}
                                                data={
                                                    machineDataMap.get(id) || []
                                                }
                                                color={getColor(idx)}
                                                lineType={lineType}
                                                showDots={showDots}
                                                formatXAxis={formatXAxis}
                                                formatTooltipLabel={
                                                    formatTooltipLabel
                                                }
                                            />
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}
                </main>
            </div>
        </div>
    );
};
