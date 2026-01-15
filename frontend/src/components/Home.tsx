import React, { useState, useEffect } from "react";
import axios from "axios";
import { ENDPOINTS } from "../api";

interface HomeProps {
    onDataLoaded: (data: any[], datasetName: string) => void;
}

export const Home: React.FC<HomeProps> = ({ onDataLoaded }) => {
    const [inputUrl, setInputUrl] = useState(
        "https://static.krevera.com/dataset.json",
    );
    const [datasetName, setDatasetName] = useState("");
    const [history, setHistory] = useState<any[]>([]);
    const [selectedUrl, setSelectedUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const [dataLoading, setDataLoading] = useState(false);

    useEffect(() => {
        loadHistory();
    }, []);

    const loadHistory = async () => {
        try {
            const res = await axios.get(ENDPOINTS.METADATA);
            setHistory(res.data.items || []);
        } catch (e) {
            console.error("Failed to load history", e);
        }
    };

    const handleIngest = async () => {
        if (!datasetName) {
            alert("Please enter a dataset name.");
            return;
        }

        setLoading(true);
        try {
            await axios.post(ENDPOINTS.INGEST, {
                dataset_url: inputUrl,
                dataset_name: datasetName,
            });
            await loadHistory();
            // Automatically select and load the new ingested dataset
            setSelectedUrl(inputUrl);
            fetchStoredData(inputUrl, datasetName);
        } finally {
            setLoading(false);
        }
    };

    const fetchStoredData = async (url: string, name?: string) => {
        setDataLoading(true);
        try {
            const res = await axios.get(
                `${ENDPOINTS.DATA}?url=${encodeURIComponent(url)}`,
            );

            let finalData = res.data;
            if (res.data.download_url) {
                console.log("Receiving S3 link...");
                const s3Res = await axios.get(res.data.download_url);
                finalData = s3Res.data;
            }

            // Find name from history if not provided
            let finalName = name;
            if (!finalName) {
                const historyItem = history.find((h) => h.url === url);
                finalName = historyItem?.dataset_name || "Unknown Dataset";
            }

            onDataLoaded(finalData, finalName || "Dataset");
        } catch (e) {
            console.error("Failed to fetch data", e);
            alert("Failed to load dataset. See console for details.");
        } finally {
            setDataLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto">
            <h1 className="text-5xl font-extrabold text-center mb-12 text-gray-800 tracking-tight">
                Krevera Data Dashboard
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                {/* Step 1: Ingest */}
                <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 transform hover:scale-[1.02] transition-transform duration-300">
                    <h2 className="text-2xl font-bold mb-6 text-gray-800 flex items-center">
                        <span className="bg-blue-100 text-blue-600 rounded-full w-8 h-8 flex items-center justify-center text-sm mr-3">
                            1
                        </span>
                        Ingest New Data
                    </h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-600 mb-1">
                                Dataset Name
                            </label>
                            <input
                                className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-gray-900 transition-all"
                                value={datasetName}
                                onChange={(e) => setDatasetName(e.target.value)}
                                placeholder="e.g. Production Run A"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-600 mb-1">
                                Data Source URL
                            </label>
                            <input
                                className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-gray-900 transition-all"
                                value={inputUrl}
                                onChange={(e) => setInputUrl(e.target.value)}
                                placeholder="https://..."
                            />
                        </div>
                        <button
                            onClick={handleIngest}
                            disabled={loading || dataLoading}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center">
                                    <svg
                                        className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                    >
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        ></circle>
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                    </svg>
                                    Ingesting...
                                </span>
                            ) : (
                                "Run Ingest"
                            )}
                        </button>
                    </div>
                </div>

                {/* Step 2: Select Existing */}
                <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 transform hover:scale-[1.02] transition-transform duration-300">
                    <h2 className="text-2xl font-bold mb-6 text-gray-800 flex items-center">
                        <span className="bg-green-100 text-green-600 rounded-full w-8 h-8 flex items-center justify-center text-sm mr-3">
                            2
                        </span>
                        Load Existing
                    </h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-600 mb-1">
                                Select Dataset
                            </label>
                            <select
                                className="w-full p-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 bg-gray-50 text-gray-900 transition-all cursor-pointer"
                                value={selectedUrl}
                                onChange={(e) => setSelectedUrl(e.target.value)}
                            >
                                <option value="">
                                    -- Choose from History --
                                </option>
                                {history.map((item) => (
                                    <option key={item.url} value={item.url}>
                                        {item.dataset_name || item.url} (
                                        {item.record_count || "?"} records)
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="pt-8">
                            <button
                                onClick={() => {
                                    if (selectedUrl)
                                        fetchStoredData(selectedUrl);
                                }}
                                disabled={
                                    !selectedUrl || dataLoading || loading
                                }
                                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {dataLoading ? (
                                    <span className="flex items-center justify-center">
                                        <svg
                                            className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                                            xmlns="http://www.w3.org/2000/svg"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                        >
                                            <circle
                                                className="opacity-25"
                                                cx="12"
                                                cy="12"
                                                r="10"
                                                stroke="currentColor"
                                                strokeWidth="4"
                                            ></circle>
                                            <path
                                                className="opacity-75"
                                                fill="currentColor"
                                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                            ></path>
                                        </svg>
                                        Loading Data...
                                    </span>
                                ) : (
                                    "Load Dataset"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
