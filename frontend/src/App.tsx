import React, { useState } from "react";
import { Home } from "./components/Home";
import { Dashboard } from "./components/Dashboard";

function App() {
    const [view, setView] = useState<"home" | "dashboard">("home");
    const [datasetName, setDatasetName] = useState("");
    const [data, setData] = useState<any[]>([]);

    const handleDataLoaded = (loadedData: any[], name: string) => {
        setData(loadedData);
        setDatasetName(name);
        setView("dashboard");
    };

    const handleBack = () => {
        setData([]);
        setDatasetName("");
        setView("home");
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 font-sans">
            {view === "home" ? (
                <div className="p-8">
                    <Home onDataLoaded={handleDataLoaded} />
                </div>
            ) : (
                <Dashboard
                    data={data}
                    datasetName={datasetName}
                    onBack={handleBack}
                />
            )}
        </div>
    );
}

export default App;
