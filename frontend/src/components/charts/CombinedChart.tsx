import React from "react";
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    Legend,
    Brush,
} from "recharts";

interface CombinedChartProps {
    data: any[];
    machineIds: string[];
    visibleMachines: Set<string>;
    selectedVariable: string;
    lineType: "monotone" | "linear" | "step";
    showDots: boolean;
    zoomDomain: [number, number] | null;
    handleBrushChange: (obj: {
        startIndex?: number;
        endIndex?: number;
    }) => void;
    formatXAxis: (tick: number | string) => string;
    formatTooltipLabel: (label: number | string) => string;
    getColor: (index: number) => string;
}

export const CombinedChart: React.FC<CombinedChartProps> = ({
    data,
    machineIds,
    visibleMachines,
    selectedVariable,
    lineType,
    showDots,
    zoomDomain,
    handleBrushChange,
    formatXAxis,
    formatTooltipLabel,
    getColor,
}) => {
    return (
        <div className="flex flex-col h-full">
            <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-gray-800">
                    Combined View: {selectedVariable}
                </h3>
            </div>
            <div className="flex-1" style={{ minHeight: "450px" }}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                        <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#f0f0f0"
                        />
                        <XAxis
                            dataKey="timestamp"
                            type="number"
                            domain={zoomDomain || ["dataMin", "dataMax"]}
                            tickFormatter={formatXAxis}
                            stroke="#9ca3af"
                            fontSize={11}
                            tickMargin={10}
                            allowDataOverflow
                        />
                        <YAxis
                            stroke="#9ca3af"
                            fontSize={11}
                            domain={["auto", "auto"]}
                            tickMargin={5}
                        />
                        <Tooltip
                            labelFormatter={formatTooltipLabel}
                            contentStyle={{
                                borderRadius: "8px",
                                border: "none",
                                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                            }}
                        />
                        <Legend verticalAlign="top" height={40} />
                        {machineIds.map(
                            (id, idx) =>
                                visibleMachines.has(id) && (
                                    <Line
                                        key={id}
                                        type={lineType}
                                        dataKey={id}
                                        name={id}
                                        stroke={getColor(idx)}
                                        strokeWidth={2}
                                        dot={
                                            showDots
                                                ? {
                                                      r: 3,
                                                      fill: getColor(idx),
                                                      strokeWidth: 0,
                                                  }
                                                : false
                                        }
                                        isAnimationActive={false}
                                        connectNulls
                                    />
                                ),
                        )}
                        <Brush
                            dataKey="timestamp"
                            height={40}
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
};
