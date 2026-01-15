import React, { useState, useRef, useCallback } from "react";
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    Brush,
} from "recharts";

interface DataPoint {
    timestamp: number;
    value: number;
}

interface SingleMachineChartProps {
    id: string;
    data: DataPoint[];
    color: string;
    lineType: "monotone" | "linear" | "step";
    showDots: boolean;
    formatXAxis: (tick: number | string) => string;
    formatTooltipLabel: (label: number | string) => string;
}

export const SingleMachineChart: React.FC<SingleMachineChartProps> = React.memo(
    ({
        id,
        data,
        color,
        lineType,
        showDots,
        formatXAxis,
        formatTooltipLabel,
    }) => {
        const [zoomDomain, setZoomDomain] = useState<[number, number] | null>(
            null,
        );
        const timeoutRef = useRef<number | null>(null);

        const handleBrushChange = useCallback(
            (obj: { startIndex?: number; endIndex?: number }) => {
                if (timeoutRef.current) {
                    clearTimeout(timeoutRef.current);
                }
                // Debounce zoom updates to improve performance
                timeoutRef.current = window.setTimeout(() => {
                    if (
                        obj &&
                        obj.startIndex !== undefined &&
                        obj.endIndex !== undefined
                    ) {
                        const start = data[obj.startIndex]?.timestamp;
                        const end = data[obj.endIndex]?.timestamp;
                        if (start !== undefined && end !== undefined) {
                            setZoomDomain([start, end]);
                        }
                    }
                }, 100);
            },
            [data],
        );

        return (
            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex justify-between items-center mb-6">
                    <h4 className="font-bold text-gray-700 flex items-center">
                        <div
                            className="w-3 h-3 rounded-full mr-2"
                            style={{
                                backgroundColor: color,
                            }}
                        ></div>
                        {id}
                    </h4>
                </div>
                <div style={{ height: "260px" }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                vertical={false}
                                stroke="#f8f8f8"
                            />
                            <XAxis
                                dataKey="timestamp"
                                type="number"
                                domain={zoomDomain || ["dataMin", "dataMax"]}
                                tickFormatter={formatXAxis}
                                stroke="#9ca3af"
                                fontSize={10}
                                allowDataOverflow
                            />
                            <YAxis
                                stroke="#9ca3af"
                                fontSize={10}
                                domain={["auto", "auto"]}
                                width={40}
                            />
                            <Tooltip labelFormatter={formatTooltipLabel} />
                            <Line
                                type={lineType}
                                dataKey="value"
                                stroke={color}
                                strokeWidth={2}
                                dot={
                                    showDots
                                        ? {
                                              r: 2.5,
                                              fill: color,
                                              strokeWidth: 0,
                                          }
                                        : false
                                }
                                isAnimationActive={false}
                            />
                            <Brush
                                dataKey="timestamp"
                                height={30}
                                stroke="#3b82f6"
                                fill="#eff6ff"
                                fillOpacity={0.6}
                                tickFormatter={formatXAxis}
                                onChange={handleBrushChange}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        );
    },
);
