export const getDashboardHtml = () => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Warden Dashboard</title>
    <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      .json-pre { white-space: pre-wrap; word-wrap: break-word; font-size: 0.75rem; }
      .fade-enter-active, .fade-leave-active { transition: opacity 0.5s; }
      .fade-enter-from, .fade-leave-to { opacity: 0; }
    </style>
</head>
<body class="bg-gray-100 text-gray-800 font-sans">
    <div id="app" class="min-h-screen">
        
        <header class="bg-slate-900 text-white p-4 shadow-lg sticky top-0 z-10">
            <div class="container mx-auto flex justify-between items-center">
                <div class="flex flex-col">
                    <h1 class="text-xl font-bold flex items-center gap-2">
                        Warden <span class="text-xs bg-slate-700 px-2 py-1 rounded text-gray-300">Logger</span>
                    </h1>
                    <span v-if="lastUpdated" class="text-[10px] text-gray-400 font-mono mt-1">
                        Last updated: {{ lastUpdated }}
                    </span>
                </div>

                <div class="flex gap-3 items-center">
                     <label class="flex items-center space-x-2 text-sm select-none cursor-pointer bg-slate-800 px-3 py-1.5 rounded hover:bg-slate-700 transition">
                        <input type="checkbox" v-model="autoRefresh" class="form-checkbox h-4 w-4 text-blue-500 rounded focus:ring-0 cursor-pointer">
                        <span :class="autoRefresh ? 'text-blue-300 font-bold' : 'text-gray-400'">Auto-Refresh</span>
                        <span v-if="autoRefresh" class="animate-spin h-3 w-3 border-2 border-blue-500 border-t-transparent rounded-full ml-1"></span>
                    </label>
                    
                    <button @click="fetchData" class="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded text-sm font-bold transition flex items-center gap-2">
                        Refresh
                    </button>
                </div>
            </div>
        </header>

        <main class="container mx-auto p-4 space-y-6">
            
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4" v-if="metrics">
                <div class="bg-white p-4 rounded shadow border-l-4 border-blue-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Total Requests</div>
                    <div class="text-2xl font-bold">{{ metrics.total_requests }}</div>
                </div>
                <div class="bg-white p-4 rounded shadow border-l-4 border-green-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Avg Latency</div>
                    <div class="text-2xl font-bold">{{ metrics.average_latency }}ms</div>
                </div>
                <div class="bg-white p-4 rounded shadow border-l-4 border-red-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Error Rate</div>
                    <div class="text-2xl font-bold">{{ metrics.error_rate.toFixed(1) }}%</div>
                </div>
                <div class="bg-white p-4 rounded shadow border-l-4 border-purple-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Throughput</div>
                    <div class="text-2xl font-bold">{{ metrics.requests_per_minute }} rpm</div>
                </div>
            </div>

            <div class="bg-white rounded shadow overflow-hidden">
                <div class="p-4 border-b bg-gray-50 flex justify-between items-center">
                    <h2 class="font-bold text-gray-700">Activity Trace</h2>
                    <div class="flex gap-2">
                         <select v-model="filterLevel" @change="fetchData" class="border rounded px-2 py-1 text-sm text-gray-700 focus:outline-none focus:border-blue-500">
                            <option value="">All</option>
                            <option value="error">Errors Only</option>
                        </select>
                    </div>
                </div>
                
                <div class="overflow-x-auto">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-gray-100 text-gray-600 uppercase text-xs">
                            <tr>
                                <th class="p-3">Method</th>
                                <th class="p-3">Path / Message</th>
                                <th class="p-3">Status</th>
                                <th class="p-3">Latency</th>
                                <th class="p-3">Time</th>
                                <th class="p-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y">
                            <tr v-for="log in logs" :key="log.id" class="hover:bg-gray-50 transition">
                                <td class="p-3">
                                    <span :class="methodClass(log.method)" class="px-2 py-0.5 rounded text-xs font-bold border inline-block min-w-[60px] text-center">
                                        {{ log.method }}
                                    </span>
                                </td>
                                <td class="p-3 font-mono text-gray-600 truncate max-w-lg" :title="log.full_url">
                                    <span v-if="log.method === 'MANUAL'" class="text-gray-800 font-semibold">{{ log.message }}</span>
                                    <span v-else>{{ log.path }}</span>
                                </td>
                                <td class="p-3">
                                    <span v-if="log.method === 'MANUAL'" :class="levelClass(log.level)" class="px-2 py-1 rounded-full text-xs font-bold uppercase">
                                        {{ log.level === 'http' ? 'Success' : log.level }}
                                    </span>
                                    <span v-else :class="statusClass(log.status_code)" class="px-2 py-1 rounded-full text-xs font-bold">
                                        {{ log.status_code }}
                                    </span>
                                </td>
                                <td class="p-3 text-gray-500">
                                    <span v-if="log.latency_ms > 0">{{ log.latency_ms }}ms</span>
                                    <span v-else class="text-gray-300">-</span>
                                </td>
                                <td class="p-3 text-gray-400 text-xs whitespace-nowrap">{{ new Date(log.timestamp).toLocaleTimeString() }}</td>
                                <td class="p-3 text-right">
                                    <button @click="selectedLog = log" class="text-blue-600 hover:text-blue-800 font-bold text-xs uppercase tracking-wide">View Details</button>
                                </td>
                            </tr>
                            <tr v-if="logs.length === 0">
                                <td colspan="6" class="p-8 text-center text-gray-400 italic">No recent activity.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

        </main>

        <div v-if="selectedLog" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 backdrop-blur-sm" @click.self="selectedLog = null">
            <div class="bg-white rounded-lg shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto transform transition-all">
                <div class="p-4 border-b flex justify-between items-center bg-gray-50 sticky top-0 z-10">
                    <div class="flex items-center gap-3">
                        <span v-if="selectedLog.method === 'MANUAL'" :class="levelClass(selectedLog.level)" class="px-3 py-1 rounded text-sm font-bold uppercase shadow-sm">
                            {{ selectedLog.level === 'http' ? 'Success' : selectedLog.level }}
                        </span>
                        <span v-else :class="statusClass(selectedLog.status_code)" class="px-3 py-1 rounded text-sm font-bold shadow-sm">
                            {{ selectedLog.status_code }}
                        </span>
                        <h3 class="font-bold text-lg text-gray-700">
                             {{ selectedLog.method === 'MANUAL' ? 'Manual Log' : 'HTTP Detail' }}
                        </h3>
                    </div>
                    <button @click="selectedLog = null" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
                </div>
                
                <div class="p-6 space-y-6">
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm bg-gray-50 p-4 rounded-lg border border-gray-100">
                        <div class="col-span-2 md:col-span-1">
                            <span class="text-gray-400 text-xs uppercase font-bold block mb-1">Time</span> 
                            <span class="font-mono text-gray-700">{{ new Date(selectedLog.timestamp).toLocaleString() }}</span>
                        </div>
                        <div class="col-span-2 md:col-span-3">
                            <span class="text-gray-400 text-xs uppercase font-bold block mb-1">Reference ID</span> 
                            <span class="font-mono text-gray-600 select-all">{{ selectedLog.id }}</span>
                        </div>
                        
                        <div v-if="selectedLog.client_ip">
                            <span class="text-gray-400 text-xs uppercase font-bold block mb-1">Client IP</span> 
                            {{ selectedLog.client_ip }}
                        </div>
                    </div>

                    <div class="space-y-2">
                        <div class="flex justify-between items-end">
                            <div class="font-bold text-xs text-gray-500 uppercase tracking-wider">
                                {{ selectedLog.method === 'MANUAL' ? 'Metadata / Context' : 'Request Body' }}
                            </div>
                        </div>
                        <div class="bg-slate-900 text-blue-200 p-4 rounded-lg shadow-inner overflow-auto max-h-60 font-mono text-xs border border-slate-700">
                            <pre v-if="selectedLog.request_body && Object.keys(selectedLog.request_body).length > 0">{{ JSON.stringify(selectedLog.request_body, null, 2) }}</pre>
                            <span v-else class="text-slate-600 italic">// No content</span>
                        </div>
                    </div>

                    <div v-if="selectedLog.response_body || selectedLog.error_message" class="space-y-2">
                        <div class="font-bold text-xs text-gray-500 uppercase tracking-wider">
                            {{ selectedLog.method === 'MANUAL' ? 'Error Details' : 'Response Body' }}
                        </div>
                        <div class="bg-slate-900 text-green-200 p-4 rounded-lg shadow-inner overflow-auto max-h-80 font-mono text-xs border border-slate-700">
                            <div v-if="selectedLog.error_message" class="text-red-400 mb-2 pb-2 border-b border-red-900 font-bold">
                                {{ selectedLog.error_message }}
                            </div>
                            <pre v-if="selectedLog.response_body">{{ JSON.stringify(selectedLog.response_body, null, 2) }}</pre>
                        </div>
                    </div>
                </div>
                
                <div class="bg-gray-50 p-4 text-center text-xs text-gray-400 border-t">
                    Warden Logger v1.0
                </div>
            </div>
        </div>

    </div>

    <script>
        const { createApp, ref, onMounted, watch } = Vue;

        createApp({
            setup() {
                const metrics = ref(null);
                const logs = ref([]);
                const selectedLog = ref(null);
                const filterLevel = ref("");
                const autoRefresh = ref(false);
                const lastUpdated = ref("");

                const methodClass = (m) => ({
                    'GET': 'text-blue-700 border-blue-200 bg-blue-50',
                    'POST': 'text-green-700 border-green-200 bg-green-50',
                    'PUT': 'text-orange-700 border-orange-200 bg-orange-50',
                    'DELETE': 'text-red-700 border-red-200 bg-red-50',
                    'MANUAL': 'text-purple-700 border-purple-200 bg-purple-50'
                }[m] || 'text-gray-700 border-gray-200 bg-gray-50');

                const statusClass = (s) => s >= 500 ? 'bg-red-100 text-red-800' : s >= 400 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800';

                const levelClass = (l) => {
                    const map = {
                        'error': 'bg-red-600 text-white',
                        'warn': 'bg-yellow-500 text-white',
                        'info': 'bg-blue-500 text-white',
                        'debug': 'bg-gray-500 text-white',
                        'http': 'bg-green-600 text-white'
                    };
                    return map[l] || 'bg-gray-400 text-white';
                };

                const getBaseUrl = () => {
                    let path = window.location.pathname;
                    return path.endsWith('/') ? path : path + '/';
                };

                const fetchData = async () => {
                    try {
                        const baseUrl = getBaseUrl();

                        // Fetch Metrics
                        const resMetrics = await fetch(baseUrl + 'api/metrics');
                        if (resMetrics.ok) {
                            metrics.value = await resMetrics.json();
                        } else {
                            console.error("Error fetching metrics:", resMetrics.status);
                        }

                        // Fetch Logs
                        const errorParam = filterLevel.value === 'error' ? '&has_error=true' : '';
                        const resLogs = await fetch(baseUrl + 'api/requests?limit=50' + errorParam);
                        
                        if (resLogs.ok) {
                             const dataLogs = await resLogs.json();
                             logs.value = dataLogs.data;
                        }

                        // Update Clock
                        const now = new Date();
                        lastUpdated.value = now.toLocaleTimeString();
                    } catch (e) { 
                        console.error("Network error:", e); 
                    }
                };

                watch(autoRefresh, (newVal) => {
                    if (newVal) fetchData();
                });

                setInterval(() => { 
                    if(autoRefresh.value) fetchData(); 
                }, 5000);

                onMounted(() => fetchData());

                return { 
                    metrics, logs, selectedLog, filterLevel, autoRefresh, lastUpdated,
                    methodClass, statusClass, levelClass, fetchData 
                };
            }
        }).mount('#app');
    </script>
</body>
</html>
`;
