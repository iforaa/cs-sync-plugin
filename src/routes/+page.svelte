<script>
    import { onMount } from "svelte";

    // State variables
    let isLoading = $state(false);
    let syncProgress = $state(0);
    let syncStatus = $state("idle"); // idle, syncing, completed, error
    let syncResults = $state(null);
    let errorMessage = $state("");
    let syncLogs = $state([]);
    let logIdCounter = 0;

    // Sync settings
    let syncSettings = $state({
        maxProducts: 20,
        includeImages: true,
        includeInventory: true,
        selectedCollections: [],
        syncMode: "update",
    });

    // API Configuration
    let betterCallSoldApiUrl = $state("https://bettercallsold.vercel.app/api");

    // Available collections from CommentSold
    let availableCollections = $state([]);
    let collectionsLoading = $state(false);

    // Load available collections
    async function loadCollections() {
        collectionsLoading = true;
        addLog("🔄 Loading collections from CommentSold...", "info");

        try {
            const response = await fetch("/api/collections");
            if (response.ok) {
                const data = await response.json();
                if (data.success) {
                    availableCollections = data.collections;
                    addLog(
                        `✅ Successfully loaded ${availableCollections.length} collections`,
                        "success",
                    );
                } else {
                    throw new Error(data.error || "Failed to load collections");
                }
            } else {
                throw new Error(
                    `HTTP ${response.status}: ${response.statusText}`,
                );
            }
        } catch (error) {
            console.error("Failed to load collections:", error);
            addLog(`❌ Failed to load collections: ${error.message}`, "error");
        } finally {
            collectionsLoading = false;
        }
    }

    // Toggle collection selection
    function toggleCollection(collectionId) {
        if (syncSettings.selectedCollections.includes(collectionId)) {
            syncSettings.selectedCollections =
                syncSettings.selectedCollections.filter(
                    (id) => id !== collectionId,
                );
        } else {
            syncSettings.selectedCollections = [
                ...syncSettings.selectedCollections,
                collectionId,
            ];
        }
    }

    // Select all collections
    function selectAllCollections() {
        syncSettings.selectedCollections = availableCollections.map(
            (c) => c.id,
        );
    }

    // Clear collection selection
    function clearCollectionSelection() {
        syncSettings.selectedCollections = [];
    }

    // Start sync process
    async function startSync() {
        if (isLoading) return;

        isLoading = true;
        syncStatus = "syncing";
        syncProgress = 0;
        errorMessage = "";
        syncResults = null;
        clearLogs();

        addLog("🚀 Starting CommentSold sync...", "info");
        addLog(
            `📋 Settings: ${syncSettings.maxProducts} max products, ${syncSettings.selectedCollections.length} collections`,
            "info",
        );
        addLog(`🔗 Target API: ${betterCallSoldApiUrl}`, "info");

        try {
            addLog("📡 Sending sync request...", "info");

            // Include the API URL in sync settings
            const syncData = {
                ...syncSettings,
                betterCallSoldApiUrl: betterCallSoldApiUrl,
            };

            const response = await fetch("/api/sync", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(syncData),
            });

            if (!response.ok) {
                let errorMessage = "Sync failed";
                try {
                    const errorData = await response.json();
                    errorMessage = errorData.error || errorMessage;
                } catch (parseError) {
                    try {
                        const errorText = await response.text();
                        errorMessage = `HTTP ${response.status}: ${errorText}`;
                    } catch (textError) {
                        errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                    }
                }
                throw new Error(errorMessage);
            }

            // Simulate progress updates
            let progressSteps = [
                {
                    progress: 10,
                    message: "📂 Loading collections from CommentSold...",
                },
                {
                    progress: 25,
                    message: "🏗️ Creating collections in BetterCallSold...",
                },
                { progress: 40, message: "🔍 Fetching product lists..." },
                { progress: 60, message: "📦 Processing product details..." },
                { progress: 80, message: "📸 Processing product images..." },
                { progress: 95, message: "✅ Finalizing sync..." },
            ];

            for (const step of progressSteps) {
                await new Promise((resolve) => setTimeout(resolve, 300));
                syncProgress = step.progress;
                addLog(step.message, "info");
            }

            const results = await response.json();

            // Process detailed logs from server if available
            if (results.logs) {
                results.logs.forEach((log) => {
                    addLog(log.message, log.type);
                });
            }

            // Add final results to logs
            addLog(`✅ Sync completed successfully!`, "success");
            addLog(
                `📊 Results: ${results.imported} imported, ${results.updated} updated, ${results.errors} errors`,
                "success",
            );

            if (results.errorMessages && results.errorMessages.length > 0) {
                addLog(`⚠️ Error details:`, "warning");
                results.errorMessages.forEach((msg) => {
                    addLog(`   • ${msg}`, "error");
                });
            }

            syncProgress = 100;
            syncStatus = "completed";
            syncResults = results;
        } catch (error) {
            console.error("Sync failed:", error);
            syncStatus = "error";
            errorMessage = error.message;
            addLog(`❌ Sync failed: ${error.message}`, "error");
        } finally {
            isLoading = false;
        }
    }

    // Add log entry
    function addLog(message, type = "info") {
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = {
            id: ++logIdCounter,
            timestamp,
            message,
            type,
        };
        syncLogs = [...syncLogs, logEntry];
    }

    // Clear logs
    function clearLogs() {
        syncLogs = [];
        logIdCounter = 0;
    }

    // Reset sync state
    function resetSync() {
        syncStatus = "idle";
        syncProgress = 0;
        syncResults = null;
        errorMessage = "";
        clearLogs();
    }

    // Load collections on mount
    onMount(() => {
        loadCollections();
    });
</script>

<svelte:head>
    <title>CommentSold Sync Plugin</title>
    <meta
        name="description"
        content="CommentSold Sync Plugin for BetterCallSold"
    />
</svelte:head>

<div class="plugin-container">
    <header class="plugin-header">
        <h1>🔄 CommentSold Sync Plugin</h1>
        <p>Sync products and collections from CommentSold to BetterCallSold</p>
    </header>

    <div class="main-content">
        <!-- Sync Settings -->
        <div class="settings-card">
            <h2>Sync Settings</h2>

            <div class="settings-section">
                <label>
                    BetterCallSold API URL:
                    <input
                        type="url"
                        bind:value={betterCallSoldApiUrl}
                        placeholder="https://bettercallsold.vercel.app/api"
                        class="url-input"
                    />
                </label>

                <label>
                    Max Products:
                    <input
                        type="number"
                        bind:value={syncSettings.maxProducts}
                        min="1"
                        max="100"
                    />
                </label>

                <label>
                    <input
                        type="checkbox"
                        bind:checked={syncSettings.includeImages}
                    />
                    Include product images
                </label>

                <label>
                    <input
                        type="checkbox"
                        bind:checked={syncSettings.includeInventory}
                    />
                    Include inventory data
                </label>

                <label>
                    Sync Mode:
                    <select bind:value={syncSettings.syncMode}>
                        <option value="update">Update existing products</option>
                        <option value="replace">Replace all products</option>
                    </select>
                </label>
            </div>

            <!-- Collection Selection -->
            <div class="collections-section">
                <h3>Collections</h3>
                <div class="collection-controls">
                    <button class="btn-secondary" onclick={selectAllCollections}
                        >Select All</button
                    >
                    <button
                        class="btn-secondary"
                        onclick={clearCollectionSelection}>Clear All</button
                    >
                    <span class="selection-count">
                        {syncSettings.selectedCollections.length} of {availableCollections.length}
                        selected
                    </span>
                </div>

                {#if collectionsLoading}
                    <div class="loading-state">
                        <div class="loading-spinner"></div>
                        <p>Loading collections...</p>
                    </div>
                {:else if availableCollections.length > 0}
                    <div class="collections-grid">
                        {#each availableCollections as collection}
                            <label class="collection-item">
                                <input
                                    type="checkbox"
                                    checked={syncSettings.selectedCollections.includes(
                                        collection.id,
                                    )}
                                    onchange={() =>
                                        toggleCollection(collection.id)}
                                />
                                <div class="collection-info">
                                    <div class="collection-name">
                                        {collection.title}
                                    </div>
                                    <div class="collection-meta">
                                        ID: {collection.id}
                                    </div>
                                </div>
                            </label>
                        {/each}
                    </div>
                {:else}
                    <div class="empty-state">
                        <p>No collections found</p>
                    </div>
                {/if}
            </div>
        </div>

        <!-- Sync Control -->
        <div class="sync-card">
            <!-- Sync Button -->
            <div class="sync-controls">
                {#if syncStatus === "idle"}
                    <button
                        class="btn-primary sync-btn"
                        onclick={startSync}
                        disabled={syncSettings.selectedCollections.length === 0}
                    >
                        🚀 Start Sync
                    </button>
                    {#if syncSettings.selectedCollections.length === 0}
                        <p class="warning-text">
                            Please select at least one collection to sync
                        </p>
                    {/if}
                {:else if syncStatus === "syncing"}
                    <div class="sync-progress">
                        <div class="progress-bar-compact">
                            <div
                                class="progress-fill"
                                style="width: {syncProgress}%"
                            ></div>
                        </div>
                        <span class="progress-text"
                            >🔄 Syncing... {syncProgress}%</span
                        >
                    </div>
                {:else if syncStatus === "completed"}
                    <button class="btn-primary sync-btn" onclick={resetSync}>
                        🔄 Sync Again
                    </button>
                {:else if syncStatus === "error"}
                    <button class="btn-secondary sync-btn" onclick={resetSync}>
                        🔄 Try Again
                    </button>
                {/if}
            </div>

            <!-- Sync Logs -->
            <div class="logs-section">
                <h3>Sync Logs ({syncLogs.length})</h3>

                {#if syncLogs.length === 0}
                    <div class="logs-empty">
                        <p>Logs will appear here during sync</p>
                    </div>
                {:else}
                    <div class="logs-list">
                        {#each syncLogs as log (log.id)}
                            <div class="log-entry log-{log.type}">
                                <span class="log-timestamp"
                                    >{log.timestamp}</span
                                >
                                <span class="log-message">{log.message}</span>
                            </div>
                        {/each}
                    </div>
                {/if}
            </div>

            <!-- Compact Status -->
            {#if syncStatus === "completed" && syncResults}
                <div class="status-compact">
                    <div class="status-summary">
                        <span class="status-item"
                            >📦 {syncResults.imported} imported</span
                        >
                        <span class="status-item"
                            >🔄 {syncResults.updated} updated</span
                        >
                        <span class="status-item"
                            >📂 {syncResults.collections_processed || 0} collections</span
                        >
                        <span class="status-item"
                            >❌ {syncResults.errors} errors</span
                        >
                    </div>
                </div>
            {:else if syncStatus === "error"}
                <div class="status-compact error">
                    <p class="error-compact">{errorMessage}</p>
                </div>
            {/if}
        </div>
    </div>
</div>

<style>
    .plugin-container {
        min-height: 100vh;
        background: #f6f6f7;
        font-family:
            system-ui,
            -apple-system,
            sans-serif;
    }

    .plugin-header {
        background: white;
        border-bottom: 1px solid #e1e1e1;
        padding: 2rem;
        text-align: center;
    }

    .plugin-header h1 {
        margin: 0 0 0.5rem 0;
        font-size: 2rem;
        font-weight: 600;
        color: #202223;
    }

    .plugin-header p {
        margin: 0 0 2rem 0;
        color: #6d7175;
        font-size: 0.875rem;
    }

    .main-content {
        padding: 2rem;
        max-width: 1200px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 2rem;
    }

    .settings-card,
    .sync-card {
        background: white;
        border: 1px solid #e1e1e1;
        border-radius: 12px;
        padding: 2rem;
    }

    .settings-card h2,
    .sync-card h3 {
        margin: 0 0 1.5rem 0;
        font-size: 1.25rem;
        font-weight: 600;
        color: #202223;
    }

    .sync-card h3 {
        font-size: 1rem;
        margin: 0 0 1rem 0;
    }

    .settings-section {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        margin-bottom: 2rem;
    }

    .settings-section label {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.875rem;
        color: #202223;
    }

    .settings-section input[type="number"],
    .settings-section input[type="url"],
    .settings-section select {
        padding: 0.5rem;
        border: 1px solid #c9cccf;
        border-radius: 4px;
        font-size: 0.875rem;
    }

    .url-input {
        width: 100%;
        max-width: 400px;
        font-family: monospace;
        font-size: 0.8125rem;
    }

    .settings-section input[type="checkbox"] {
        width: 16px;
        height: 16px;
    }

    .collections-section h3 {
        margin: 0 0 1rem 0;
        font-size: 1rem;
        color: #202223;
    }

    .collection-controls {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 1rem;
    }

    .selection-count {
        font-size: 0.875rem;
        color: #6d7175;
    }

    .collections-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 0.75rem;
        max-height: 300px;
        overflow-y: auto;
        border: 1px solid #e1e1e1;
        border-radius: 6px;
        padding: 1rem;
        background: #fafbfb;
    }

    .collection-item {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.75rem;
        background: white;
        border: 1px solid #e1e1e1;
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .collection-item:hover {
        background: #f6f6f7;
        border-color: #c9cccf;
    }

    .collection-item input[type="checkbox"] {
        width: 16px;
        height: 16px;
    }

    .collection-info {
        flex: 1;
    }

    .collection-name {
        font-weight: 500;
        color: #202223;
        font-size: 0.875rem;
    }

    .collection-meta {
        font-size: 0.75rem;
        color: #6d7175;
    }

    .loading-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 2rem;
        text-align: center;
    }

    .loading-spinner {
        width: 32px;
        height: 32px;
        border: 3px solid #f0f0f0;
        border-top-color: #005bd3;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        margin-bottom: 1rem;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }

    .empty-state {
        text-align: center;
        padding: 2rem;
        color: #6d7175;
    }

    /* New compact sync components */
    .sync-controls {
        margin-bottom: 1.5rem;
        text-align: center;
    }

    .sync-btn {
        padding: 0.75rem 1.5rem;
        font-size: 0.875rem;
        font-weight: 500;
        border-radius: 6px;
        border: none;
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .sync-progress {
        display: flex;
        align-items: center;
        gap: 1rem;
        justify-content: center;
    }

    .progress-bar-compact {
        width: 200px;
        height: 6px;
        background: #f0f0f0;
        border-radius: 3px;
        overflow: hidden;
    }

    .progress-text {
        font-size: 0.875rem;
        color: #202223;
        font-weight: 500;
        white-space: nowrap;
    }

    .logs-section {
        margin-bottom: 1rem;
    }

    .status-compact {
        padding: 1rem;
        background: #f6f6f7;
        border-radius: 6px;
        border-top: 1px solid #e1e1e1;
    }

    .status-compact.error {
        background: #fef2f2;
        border-top-color: #fecaca;
    }

    .status-summary {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        justify-content: center;
        align-items: center;
    }

    .status-item {
        font-size: 0.875rem;
        color: #202223;
        font-weight: 500;
        white-space: nowrap;
    }

    .error-compact {
        margin: 0;
        font-size: 0.875rem;
        color: #991b1b;
        text-align: center;
    }

    .progress-fill {
        height: 100%;
        background: #00a96e;
        border-radius: 3px;
        transition: width 0.3s ease;
    }

    .warning-text {
        color: #d97706;
        font-size: 0.875rem;
        margin-top: 0.5rem;
    }

    .btn-primary,
    .btn-secondary {
        padding: 0.75rem 1.5rem;
        border: none;
        border-radius: 8px;
        font-size: 0.875rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s ease;
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
    }

    .btn-primary {
        background: #005bd3;
        color: white;
    }

    .btn-primary:hover:not(:disabled) {
        background: #004bb5;
    }

    .btn-primary:disabled {
        background: #c9cccf;
        cursor: not-allowed;
    }

    .btn-secondary {
        background: white;
        color: #6d7175;
        border: 1px solid #c9cccf;
    }

    .btn-secondary:hover:not(:disabled) {
        background: #f6f6f7;
        border-color: #b3b7bb;
    }

    .btn-large {
        padding: 1rem 2rem;
        font-size: 1rem;
    }

    .logs-empty {
        text-align: center;
        padding: 2rem;
        color: #6d7175;
        font-size: 0.875rem;
    }

    .logs-list {
        max-height: 300px;
        overflow-y: auto;
        background: #fafbfb;
        border-radius: 6px;
        border: 1px solid #e1e1e1;
    }

    .log-entry {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 0.5rem 0.75rem;
        border-bottom: 1px solid #f0f0f0;
        font-family: monospace;
        font-size: 0.75rem;
        line-height: 1.4;
    }

    .log-entry:last-child {
        border-bottom: none;
    }

    .log-timestamp {
        color: #6d7175;
        font-weight: 500;
        white-space: nowrap;
        min-width: 80px;
    }

    .log-message {
        flex: 1;
        word-break: break-word;
    }

    .log-entry.log-info {
        background: white;
    }

    .log-entry.log-success {
        background: #f0fdf4;
        border-left: 3px solid #00a96e;
    }

    .log-entry.log-success .log-message {
        color: #047857;
        font-weight: 500;
    }

    .log-entry.log-error {
        background: #fef2f2;
        border-left: 3px solid #d72c0d;
    }

    .log-entry.log-error .log-message {
        color: #991b1b;
        font-weight: 500;
    }

    .log-entry.log-warning {
        background: #fffbeb;
        border-left: 3px solid #d97706;
    }

    .log-entry.log-warning .log-message {
        color: #92400e;
        font-weight: 500;
    }

    @media (max-width: 1024px) {
        .main-content {
            grid-template-columns: 1fr;
        }
    }

    @media (max-width: 768px) {
        .plugin-header,
        .main-content {
            padding: 1rem;
        }

        .settings-card,
        .status-card,
        .logs-card {
            padding: 1.5rem;
        }

        .collection-controls {
            flex-direction: column;
            align-items: stretch;
            gap: 0.5rem;
        }
    }
</style>
