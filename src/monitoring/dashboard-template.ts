export const getDashboardHtml = () => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Warden Dashboard</title>
    <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
      .json-pre { white-space: pre-wrap; word-wrap: break-word; font-size: 0.75rem; }
      .fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
      .fade-enter-from, .fade-leave-to { opacity: 0; }
    </style>
</head>
<body class="bg-slate-50 text-slate-800 font-sans">
    <div id="app" class="min-h-screen flex flex-col">
        
        <header class="bg-slate-900 text-white p-4 shadow-lg sticky top-0 z-20">
            <div class="container mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
                <div class="flex flex-col items-center md:items-start">
                    <h1 class="text-xl font-bold flex items-center gap-2">
                        Warden <span class="text-xs bg-indigo-600 px-2 py-0.5 rounded text-white tracking-wider">LOGS</span>
                    </h1>
                    <span v-if="lastUpdated" class="text-[10px] text-slate-400 font-mono mt-1">
                        Updated: {{ lastUpdated }}
                    </span>
                </div>

                <div class="flex gap-3 items-center">
                     <label class="flex items-center space-x-2 text-sm select-none cursor-pointer bg-slate-800 px-3 py-2 rounded-lg hover:bg-slate-700 transition border border-slate-700">
                        <input type="checkbox" v-model="autoRefresh" class="form-checkbox h-4 w-4 text-indigo-500 rounded focus:ring-0 cursor-pointer">
                        <span :class="autoRefresh ? 'text-indigo-300 font-bold' : 'text-slate-400'">Live</span>
                        <span v-if="autoRefresh" class="animate-pulse h-2 w-2 bg-green-500 rounded-full ml-1"></span>
                    </label>
                    
                    <button @click="refreshAll" class="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 shadow-md active:transform active:scale-95">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        Refresh
                    </button>
                </div>
            </div>
        </header>

        <main class="container mx-auto p-4 space-y-6 flex-grow">
            
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4" v-if="metrics">
                <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100 relative overflow-hidden group">
                    <div class="text-slate-500 text-xs uppercase font-bold tracking-wider">Total Requests</div>
                    <div class="text-2xl md:text-3xl font-black text-slate-800 mt-1">{{ metrics.total_requests.toLocaleString() }}</div>
                </div>
                <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100 relative overflow-hidden group">
                    <div class="text-slate-500 text-xs uppercase font-bold tracking-wider">Avg Latency</div>
                    <div class="text-2xl md:text-3xl font-black text-slate-800 mt-1">{{ metrics.average_latency }}<span class="text-sm text-slate-400 font-normal ml-1">ms</span></div>
                </div>
                <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100 relative overflow-hidden group">
                    <div class="text-slate-500 text-xs uppercase font-bold tracking-wider">Error Rate</div>
                    <div class="text-2xl md:text-3xl font-black text-slate-800 mt-1" :class="metrics.error_rate > 5 ? 'text-red-600' : 'text-slate-800'">
                        {{ metrics.error_rate.toFixed(1) }}<span class="text-sm text-slate-400 font-normal ml-1">%</span>
                    </div>
                </div>
                <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100 relative overflow-hidden group">
                    <div class="text-slate-500 text-xs uppercase font-bold tracking-wider">Throughput</div>
                    <div class="text-2xl md:text-3xl font-black text-slate-800 mt-1">{{ metrics.requests_per_minute }} <span class="text-sm text-slate-400 font-normal ml-1">rpm</span></div>
                </div>
            </div>

            <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100">
                <h3 class="font-bold text-slate-700 mb-4 flex items-center gap-2">
                    <span class="w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></span>
                    Live Traffic (Requests/Min)
                </h3>
                <div class="relative w-full h-64">
                    <canvas id="trafficChart"></canvas>
                </div>
            </div>

            <div class="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <div class="p-4 border-b border-slate-100 bg-white flex flex-col md:flex-row justify-between items-center gap-4">
                    <h2 class="font-bold text-slate-700 flex items-center gap-2">
                        Logs Inspector
                        <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs">{{ logs.length }}</span>
                    </h2>
                    <div class="flex items-center gap-2 w-full md:w-auto">
                         <div class="relative w-full md:w-auto">
                             <select v-model="filterLevel" @change="resetAndFetch" class="w-full md:w-48 appearance-none bg-slate-50 border border-slate-200 text-slate-700 py-2 px-3 pr-8 rounded leading-tight focus:outline-none focus:bg-white focus:border-indigo-500 text-sm">
                                <option value="">All Statuses</option>
                                <option value="error">Errors Only (>= 400)</option>
                            </select>
                         </div>
                    </div>
                </div>
                
                <div class="overflow-x-auto">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-slate-50 text-slate-500 uppercase text-xs font-semibold tracking-wider">
                            <tr>
                                <th class="p-3">Method</th>
                                <th class="p-3">Path</th>
                                <th class="p-3">Status</th>
                                <th class="p-3">Latency</th>
                                <th class="p-3">Time</th>
                                <th class="p-3 text-right"></th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            <tr v-for="log in logs" :key="log.id" class="hover:bg-slate-50 transition cursor-pointer group" @click="selectedLog = log">
                                <td class="p-3">
                                    <span :class="methodClass(log.method)" class="px-2.5 py-1 rounded-md text-[10px] font-black border tracking-wide w-16 text-center block shadow-sm">
                                        {{ log.method }}
                                    </span>
                                </td>
                                <td class="p-3 max-w-xs md:max-w-md lg:max-w-lg truncate font-mono text-slate-600 text-xs">
                                    <span v-if="log.method === 'MANUAL'" class="text-indigo-600 font-semibold">{{ log.message }}</span>
                                    <span v-else>{{ log.path }}</span>
                                </td>
                                <td class="p-3">
                                    <span v-if="log.method === 'MANUAL'" :class="levelClass(log.level)" class="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide">
                                        {{ log.level === 'http' ? 'OK' : log.level }}
                                    </span>
                                    <span v-else :class="statusClass(log.status_code)" class="px-2.5 py-0.5 rounded-full text-xs font-bold border">
                                        {{ log.status_code }}
                                    </span>
                                </td>
                                <td class="p-3 text-slate-500 font-mono text-xs">
                                    <span v-if="log.latency_ms !== undefined && log.latency_ms !== null">{{ log.latency_ms }}ms</span>
                                    <span v-else class="text-slate-300">-</span>
                                </td>
                                <td class="p-3 text-slate-400 text-xs whitespace-nowrap">{{ new Date(log.timestamp).toLocaleTimeString() }}</td>
                                <td class="p-3 text-right">
                                    <span class="text-indigo-600 opacity-0 group-hover:opacity-100 transition text-xs font-bold">VIEW &rarr;</span>
                                </td>
                            </tr>
                            <tr v-if="logs.length === 0">
                                <td colspan="6" class="p-12 text-center text-slate-400">
                                    <span class="text-sm">No logs found</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div class="p-3 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
                    <button @click="prevPage" :disabled="cursorStack.length === 0" class="px-3 py-1.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50 transition">
                        &larr; Prev
                    </button>
                    <span class="text-xs text-slate-400 uppercase font-bold tracking-wider">Page {{ cursorStack.length + 1 }}</span>
                    <button @click="nextPage" :disabled="!nextCursor" class="px-3 py-1.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-50 transition">
                        Next &rarr;
                    </button>
                </div>
            </div>

        </main>

        <div v-if="selectedLog" class="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm transition-opacity" @click.self="selectedLog = null">
            <div class="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto transform transition-all scale-100 flex flex-col">
                <div class="p-4 border-b flex justify-between items-center bg-slate-50 sticky top-0 z-10">
                    <div class="flex items-center gap-3">
                        <span v-if="selectedLog.method === 'MANUAL'" :class="levelClass(selectedLog.level)" class="px-3 py-1 rounded text-sm font-bold uppercase shadow-sm">
                            {{ selectedLog.level === 'http' ? 'Success' : selectedLog.level }}
                        </span>
                        <span v-else :class="statusClass(selectedLog.status_code)" class="px-3 py-1 rounded text-sm font-bold shadow-sm border">
                            {{ selectedLog.status_code }}
                        </span>
                        <div>
                             <h3 class="font-bold text-slate-700 text-lg leading-none">
                                {{ selectedLog.method === 'MANUAL' ? 'Manual Log' : selectedLog.method + ' Request' }}
                            </h3>
                            <div class="text-xs text-slate-400 font-mono mt-1">{{ selectedLog.id }}</div>
                        </div>
                    </div>
                    <button @click="selectedLog = null" class="text-slate-400 hover:text-slate-600 transition p-2 hover:bg-slate-200 rounded-full">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                
                <div class="p-6 space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                         <div class="bg-slate-50 p-3 rounded border border-slate-100">
                            <span class="text-slate-400 text-[10px] uppercase font-bold block mb-1">Timestamp</span> 
                            <span class="font-mono text-slate-700">{{ new Date(selectedLog.timestamp).toLocaleString() }}</span>
                        </div>
                         <div class="bg-slate-50 p-3 rounded border border-slate-100">
                            <span class="text-slate-400 text-[10px] uppercase font-bold block mb-1">Path</span> 
                            <span class="font-mono text-slate-700 break-all">{{ selectedLog.full_url || selectedLog.path }}</span>
                        </div>
                         <div class="bg-slate-50 p-3 rounded border border-slate-100">
                            <span class="text-slate-400 text-[10px] uppercase font-bold block mb-1">Client Info</span> 
                            <span class="font-mono text-slate-700">{{ selectedLog.client_ip || 'Unknown IP' }}</span>
                        </div>
                    </div>

                    <div class="space-y-2">
                        <div class="flex items-center gap-2">
                            <span class="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                            <span class="font-bold text-xs text-slate-500 uppercase tracking-wider">Request Body</span>
                        </div>
                        <div class="bg-slate-900 text-blue-100 p-4 rounded-lg shadow-inner overflow-auto max-h-60 font-mono text-xs border border-slate-800">
                            <pre v-if="selectedLog.request_body && Object.keys(selectedLog.request_body).length > 0">{{ JSON.stringify(selectedLog.request_body, null, 2) }}</pre>
                            <span v-else class="text-slate-600 italic">// Empty</span>
                        </div>
                    </div>

                    <div class="space-y-2" v-if="selectedLog.response_body || selectedLog.error_message">
                        <div class="flex items-center gap-2">
                            <span class="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                            <span class="font-bold text-xs text-slate-500 uppercase tracking-wider">Response / Error</span>
                        </div>
                        <div class="bg-slate-900 text-green-100 p-4 rounded-lg shadow-inner overflow-auto max-h-96 font-mono text-xs border border-slate-800">
                            <div v-if="selectedLog.error_message" class="text-red-400 mb-3 pb-3 border-b border-red-900/50 font-bold flex items-start gap-2">
                                <span>⚠️</span> <div>{{ selectedLog.error_message }}</div>
                            </div>
                            <pre v-if="selectedLog.response_body">{{ JSON.stringify(selectedLog.response_body, null, 2) }}</pre>
                        </div>
                    </div>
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
                
                const currentCursor = ref(null);
                const nextCursor = ref(null);
                const cursorStack = ref([]); 

                let trafficChart = null;
                let lastChartUpdate = 0; // Freno para el gráfico

                const methodClass = (m) => ({
                    'GET': 'text-blue-700 border-blue-200 bg-blue-50',
                    'POST': 'text-emerald-700 border-emerald-200 bg-emerald-50',
                    'PUT': 'text-orange-700 border-orange-200 bg-orange-50',
                    'DELETE': 'text-red-700 border-red-200 bg-red-50',
                    'MANUAL': 'text-purple-700 border-purple-200 bg-purple-50'
                }[m] || 'text-slate-700 border-slate-200 bg-slate-50');

                const statusClass = (s) => s >= 500 ? 'bg-red-50 text-red-600 border-red-200' : s >= 400 ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-emerald-50 text-emerald-600 border-emerald-200';

                const levelClass = (l) => {
                    const map = { 'error': 'bg-red-500 text-white', 'warn': 'bg-amber-500 text-white', 'info': 'bg-blue-500 text-white', 'debug': 'bg-slate-500 text-white', 'http': 'bg-emerald-500 text-white' };
                    return map[l] || 'bg-slate-400 text-white';
                };

                const getBaseUrl = () => {
                    let path = window.location.pathname;
                    return path.endsWith('/') ? path : path + '/';
                };

                const initChart = () => {
                    const ctx = document.getElementById('trafficChart');
                    if (ctx) {
                        trafficChart = new Chart(ctx, {
                            type: 'line',
                            data: {
                                labels: [],
                                datasets: [{
                                    label: 'Requests per Minute',
                                    data: [],
                                    borderColor: '#4f46e5',
                                    backgroundColor: (context) => {
                                        const ctx = context.chart.ctx;
                                        const gradient = ctx.createLinearGradient(0, 0, 0, 300);
                                        gradient.addColorStop(0, 'rgba(79, 70, 229, 0.3)');
                                        gradient.addColorStop(1, 'rgba(79, 70, 229, 0.0)');
                                        return gradient;
                                    },
                                    fill: true,
                                    tension: 0.4,
                                    pointRadius: 4,
                                    pointBackgroundColor: '#fff',
                                    pointBorderColor: '#4f46e5',
                                    pointBorderWidth: 2
                                }]
                            },
                            options: {
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
                                scales: {
                                    x: { display: true, grid: { display: false }, ticks: { maxTicksLimit: 8, font: { size: 10 } } },
                                    y: { beginAtZero: true, grid: { borderDash: [4, 4], color: '#f1f5f9' } }
                                },
                                interaction: { mode: 'nearest', axis: 'x', intersect: false }
                            }
                        });
                    }
                };

                const updateChart = (rpm) => {
                    if (!trafficChart) return;
                    
                    const nowTs = Date.now();
                    // LÓGICA DE FRENO: Solo actualizamos si pasó 1 minuto (60000ms)
                    // o si es la primera vez que se carga (lastChartUpdate == 0)
                    if (lastChartUpdate > 0 && (nowTs - lastChartUpdate) < 60000) {
                        return;
                    }

                    lastChartUpdate = nowTs;
                    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    
                    if (trafficChart.data.labels.length > 20) {
                        trafficChart.data.labels.shift();
                        trafficChart.data.datasets[0].data.shift();
                    }
                    trafficChart.data.labels.push(timeLabel);
                    trafficChart.data.datasets[0].data.push(rpm);
                    trafficChart.update();
                }

                const fetchData = async (cursor = null) => {
                    try {
                        const baseUrl = getBaseUrl();
                        
                        // 1. Siempre actualizamos las Tarjetas (Live)
                        const resMetrics = await fetch(baseUrl + 'api/metrics');
                        if (resMetrics.ok) {
                            const m = await resMetrics.json();
                            metrics.value = m;
                            updateChart(m.requests_per_minute);
                        }

                        // 2. Siempre actualizamos la Tabla de Logs (Live)
                        let url = baseUrl + 'api/requests?limit=20';
                        if (filterLevel.value === 'error') url += '&has_error=true';
                        if (cursor) url += '&cursor=' + cursor;

                        const resLogs = await fetch(url);
                        if (resLogs.ok) {
                            const dataLogs = await resLogs.json();
                            logs.value = dataLogs.data;
                            nextCursor.value = dataLogs.pagination.next_cursor;
                        }

                        lastUpdated.value = new Date().toLocaleTimeString();
                    } catch (e) { console.error(e); }
                };

                const refreshAll = () => fetchData(currentCursor.value);
                const resetAndFetch = () => {
                    currentCursor.value = null;
                    cursorStack.value = [];
                    fetchData(null);
                };

                const nextPage = () => {
                    if(nextCursor.value) {
                        cursorStack.value.push(currentCursor.value);
                        currentCursor.value = nextCursor.value;
                        fetchData(nextCursor.value);
                    }
                };

                const prevPage = () => {
                    if(cursorStack.value.length > 0) {
                        const prev = cursorStack.value.pop();
                        currentCursor.value = prev;
                        fetchData(prev);
                    }
                };

                watch(autoRefresh, (val) => { if(val) refreshAll(); });
                
                setInterval(() => { if(autoRefresh.value) refreshAll(); }, 5000);

                onMounted(() => {
                    fetchData();
                    setTimeout(initChart, 500); 
                });

                return { 
                    metrics, logs, selectedLog, filterLevel, autoRefresh, lastUpdated,
                    methodClass, statusClass, levelClass, refreshAll,
                    nextPage, prevPage, cursorStack, nextCursor, resetAndFetch
                };
            }
        }).mount('#app');
    </script>
</body>
</html>
`;
