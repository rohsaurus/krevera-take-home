const API_BASE_URL = import.meta.env.VITE_API_BASE;

if (!API_BASE_URL) {
    console.error("VITE_API_BASE is undefined! The frontend cannot talk to the backend.");
} else {
    console.log("API Base successfully loaded:", API_BASE_URL);
}

// Ensure there is no trailing slash, then append the endpoints
const cleanBase = API_BASE_URL?.endsWith('/') 
    ? API_BASE_URL.slice(0, -1) 
    : API_BASE_URL;

export const ENDPOINTS = {
    INGEST: `${cleanBase}/ingest`,
    METADATA: `${cleanBase}/metadata`,
    DATA: `${cleanBase}/data`
};