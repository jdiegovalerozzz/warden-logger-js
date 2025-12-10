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
    </style>
</head>
<body class="bg-gray-100 text-gray-800 font-sans">
    <div id="app" class="min-h-screen">
        
        <header class="bg-slate-900 text-white p-4 shadow-lg sticky top-0 z-10">
            <div class="container mx-auto flex justify-between items-center">
                <h1 class="text-xl font-bold flex items-center gap-2">
                    Warden <span class="text-xs bg-slate-700 px-2 py-1 rounded text-gray-300">Logger</span>
                </h1>
                <button @click="fetchData" class="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded text-sm font-bold transition">
                    Actualizar
                </button>
            </div>
        </header>

        <main class="container mx-auto p-4 space-y-6">
            
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4" v-if="metrics">
                <div class="bg-white p-4 rounded shadow border-l-4 border-blue-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Total Requests (1h)</div>
                    <div class="text-2xl font-bold">{{ metrics.total_requests }}</div>
                </div>
                <div class="bg-white p-4 rounded shadow border-l-4 border-green-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Latencia Promedio</div>
                    <div class="text-2xl font-bold">{{ metrics.average_latency }}ms</div>
                </div>
                <div class="bg-white p-4 rounded shadow border-l-4 border-red-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Tasa de Error</div>
                    <div class="text-2xl font-bold">{{ metrics.error_rate.toFixed(1) }}%</div>
                </div>
                <div class="bg-white p-4 rounded shadow border-l-4 border-purple-500">
                    <div class="text-gray-500 text-xs uppercase font-bold">Velocidad</div>
                    <div class="text-2xl font-bold">{{ metrics.requests_per_minute }} rpm</div>
                </div>
            </div>

            <div class="bg-white rounded shadow overflow-hidden">
                <div class="p-4 border-b bg-gray-50 flex justify-between items-center">
                    <h2 class="font-bold text-gray-700">Últimas Peticiones</h2>
                    <label class="flex items-center space-x-2 text-sm">
                        <input type="checkbox" v-model="onlyErrors" @change="fetchData" class="form-checkbox h-4 w-4 text-red-600">
                        <span>Solo Errores</span>
                    </label>
                </div>
                
                <div class="overflow-x-auto">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-gray-100 text-gray-600 uppercase text-xs">
                            <tr>
                                <th class="p-3">Método</th>
                                <th class="p-3">Ruta (Path)</th>
                                <th class="p-3">Status</th>
                                <th class="p-3">Latencia</th>
                                <th class="p-3">Hora</th>
                                <th class="p-3">Detalle</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y">
                            <tr v-for="log in logs" :key="log.id" class="hover:bg-gray-50 transition">
                                <td class="p-3 font-bold">{{ log.method }}</td>
                                <td class="p-3 font-mono text-gray-600 truncate max-w-xs" :title="log.full_url">{{ log.path }}</td>
                                <td class="p-3">
                                    <span :class="log.status_code >= 400 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'" class="px-2 py-1 rounded-full text-xs font-bold">
                                        {{ log.status_code }}
                                    </span>
                                </td>
                                <td class="p-3 text-gray-500">{{ log.latency_ms }}ms</td>
                                <td class="p-3 text-gray-400 text-xs">{{ new Date(log.timestamp).toLocaleTimeString() }}</td>
                                <td class="p-3">
                                    <button @click="selectedLog = log" class="text-blue-600 hover:underline font-bold">Ver</button>
                                </td>
                            </tr>
                            <tr v-if="logs.length === 0">
                                <td colspan="6" class="p-8 text-center text-gray-400">No hay datos todavía... haz algunas peticiones a tu API.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

        </main>

        <div v-if="selectedLog" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" @click.self="selectedLog = null">
            <div class="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                <div class="p-4 border-b flex justify-between items-center bg-gray-50 sticky top-0">
                    <h3 class="font-bold text-lg">Detalle del Request</h3>
                    <button @click="selectedLog = null" class="text-gray-500 hover:text-red-500 font-bold text-xl">✕</button>
                </div>
                
                <div class="p-6 space-y-4">
                    <div class="grid grid-cols-2 gap-4 text-sm bg-gray-50 p-4 rounded">
                        <div><span class="font-bold text-gray-500">ID:</span> <span class="font-mono">{{ selectedLog.id }}</span></div>
                        <div><span class="font-bold text-gray-500">IP:</span> {{ selectedLog.client_ip }}</div>
                        <div><span class="font-bold text-gray-500">Browser:</span> {{ selectedLog.user_agent }}</div>
                        <div><span class="font-bold text-gray-500">Fecha:</span> {{ selectedLog.timestamp }}</div>
                    </div>

                    <div class="space-y-2">
                        <div class="font-bold text-xs text-gray-500 uppercase">Request Body</div>
                        <div class="bg-slate-800 text-blue-300 p-3 rounded overflow-auto max-h-40 font-mono text-xs">
                            <pre>{{ JSON.stringify(selectedLog.request_body, null, 2) || 'Sin body' }}</pre>
                        </div>
                    </div>

                    <div class="space-y-2">
                        <div class="font-bold text-xs text-gray-500 uppercase">Response Body</div>
                        <div class="bg-slate-800 text-green-300 p-3 rounded overflow-auto max-h-40 font-mono text-xs">
                            <pre>{{ JSON.stringify(selectedLog.response_body, null, 2) || 'Sin body' }}</pre>
                        </div>
                    </div>
                </div>
            </div>
        </div>

    </div>

    <script>
        const { createApp, ref, onMounted } = Vue;

        createApp({
            setup() {
                // Variables reactivas (Estado)
                const metrics = ref(null);
                const logs = ref([]);
                const selectedLog = ref(null);
                const onlyErrors = ref(false);

                // Función para llamar a TU API (Backend)
                const fetchData = async () => {
                    try {
                        // 1. Pedir Métricas
                        const resMetrics = await fetch('./api/metrics');
                        metrics.value = await resMetrics.json();

                        // 2. Pedir Logs
                        const errorParam = onlyErrors.value ? '&has_error=true' : '';
                        const resLogs = await fetch('./api/requests?limit=50' + errorParam);
                        const dataLogs = await resLogs.json();
                        logs.value = dataLogs.data;
                    } catch (e) {
                        console.error("Error cargando datos:", e);
                    }
                };

                // Cargar datos al iniciar
                onMounted(() => fetchData());

                return { 
                    metrics, logs, selectedLog, onlyErrors, 
                    fetchData 
                };
            }
        }).mount('#app');
    </script>
</body>
</html>
`;