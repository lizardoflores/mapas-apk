package com.lizardo.ruta5pois.ui.viewmodel

import android.content.Context
import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.lizardo.ruta5pois.data.local.PoiFileSerializer
import com.lizardo.ruta5pois.data.local.PreferencesDataStore
import com.lizardo.ruta5pois.data.model.MapLayerType
import com.lizardo.ruta5pois.data.model.Poi
import com.lizardo.ruta5pois.data.model.UserSettings
import com.lizardo.ruta5pois.domain.repository.PoiRepository
import com.lizardo.ruta5pois.ui.util.GeoPointData
import com.lizardo.ruta5pois.ui.util.LocationHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.UUID

data class MapCameraCommand(
    val lat: Double,
    val lng: Double,
    val zoom: Double,
    val requestId: Long = System.nanoTime()
)

data class MainUiState(
    val isLoading: Boolean = true,
    val poisBySala: Map<String, List<Poi>> = emptyMap(),
    val availableSalas: List<String> = Poi.DEFAULT_SALAS,
    val availableCategories: List<String> = Poi.CATEGORIAS_CONSOLIDADAS,
    val filteredPois: List<Poi> = emptyList(),
    val selectedSala: String = UserSettings.TODAS_LAS_SALAS,
    val selectedSentido: String = SENTIDO_TODOS,
    val selectedCategory: String = CATEGORIA_TODAS,
    val searchQuery: String = "",
    val userSettings: UserSettings = UserSettings(),
    val userLocation: GeoPointData = LocationHelper.FALLBACK_POINT,
    val selectedPoi: Poi? = null,
    val editingPoi: Poi? = null,
    val isEditorVisible: Boolean = false,
    val isSettingsVisible: Boolean = false,
    val cameraCommand: MapCameraCommand? = null,
    val statusMessage: String? = null
) {
    companion object {
        const val SENTIDO_TODOS = "Todos"
        const val CATEGORIA_TODAS = "Todas"
    }
}

class MainViewModel(
    private val repository: PoiRepository,
    private val preferencesDataStore: PreferencesDataStore
) : ViewModel() {

    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    init {
        observeSettings()
        observeRooms()
    }

    private fun observeSettings() {
        viewModelScope.launch {
            preferencesDataStore.userSettings.collect { settings ->
                _uiState.update { current ->
                    val next = current.copy(
                        userSettings = settings,
                        selectedSala = settings.activeSala
                    )
                    recomputeFilters(next)
                }
            }
        }
    }

    private fun observeRooms() {
        viewModelScope.launch {
            repository.observeAllRooms().collect { roomsMap ->
                _uiState.update { current ->
                    val discoveredSalas = (Poi.DEFAULT_SALAS + roomsMap.keys)
                        .map { it.trim() }
                        .filter { it.isNotBlank() }
                        .distinct()

                    val discoveredCategories = (
                        Poi.CATEGORIAS_CONSOLIDADAS +
                            roomsMap.values.flatten().map { it.tipoParada }
                        )
                        .map { it.trim() }
                        .filter { it.isNotBlank() }
                        .distinct()

                    val refreshedSelectedPoi = current.selectedPoi?.let { prev ->
                        roomsMap[prev.sala]?.firstOrNull { it.id == prev.id }
                    }

                    val next = current.copy(
                        isLoading = false,
                        poisBySala = roomsMap,
                        availableSalas = discoveredSalas,
                        availableCategories = discoveredCategories,
                        selectedPoi = refreshedSelectedPoi
                    )
                    recomputeFilters(next)
                }
            }
        }
    }

    private fun recomputeFilters(state: MainUiState): MainUiState {
        val baseList = if (state.selectedSala == UserSettings.TODAS_LAS_SALAS) {
            state.poisBySala.values.flatten()
        } else {
            state.poisBySala[state.selectedSala].orEmpty()
        }

        val query = state.searchQuery.trim().lowercase()

        val filtered = baseList.filter { poi ->
            val matchSentido = state.selectedSentido == MainUiState.SENTIDO_TODOS ||
                poi.sentido.equals(state.selectedSentido, ignoreCase = true)

            val matchCategory = state.selectedCategory == MainUiState.CATEGORIA_TODAS ||
                poi.tipoParada.equals(state.selectedCategory, ignoreCase = true)

            val matchQuery = query.isEmpty() ||
                poi.lugar.lowercase().contains(query) ||
                poi.tipoParada.lowercase().contains(query) ||
                poi.sala.lowercase().contains(query) ||
                poi.km.lowercase().contains(query)

            matchSentido && matchCategory && matchQuery
        }.sortedBy { it.km.replace(",", ".").toDoubleOrNull() ?: Double.MAX_VALUE }

        return state.copy(filteredPois = filtered)
    }

    fun selectSala(sala: String) {
        viewModelScope.launch {
            preferencesDataStore.setActiveSala(sala)
        }
        _uiState.update { recomputeFilters(it.copy(selectedSala = sala)) }
    }

    fun selectSentido(sentido: String) {
        _uiState.update { recomputeFilters(it.copy(selectedSentido = sentido)) }
    }

    fun selectCategory(category: String) {
        _uiState.update { recomputeFilters(it.copy(selectedCategory = category)) }
    }

    fun updateSearchQuery(query: String) {
        _uiState.update { recomputeFilters(it.copy(searchQuery = query)) }
    }

    fun selectMapLayer(layer: MapLayerType) {
        viewModelScope.launch {
            preferencesDataStore.setMapLayer(layer)
        }
    }

    fun updateUserAlias(alias: String) {
        viewModelScope.launch {
            preferencesDataStore.setUserAlias(alias)
            postMessage("Alias actualizado: ${alias.trim().ifBlank { "Lizardo" }}")
        }
    }

    fun refreshUserLocation(context: Context, centerMap: Boolean = true) {
        viewModelScope.launch {
            val location = LocationHelper.getCurrentLocation(context)
            _uiState.update { current ->
                current.copy(
                    userLocation = location,
                    cameraCommand = if (centerMap) {
                        MapCameraCommand(lat = location.lat, lng = location.lng, zoom = 15.0)
                    } else {
                        current.cameraCommand
                    },
                    statusMessage = if (location.isFallback) {
                        "Ubicación de respaldo aplicada (-33.495, -70.713)."
                    } else {
                        current.statusMessage
                    }
                )
            }
        }
    }

    fun onMarkerSelected(poi: Poi) {
        _uiState.update {
            it.copy(selectedPoi = poi)
        }
    }

    fun onPoiSelectedFromList(poi: Poi) {
        _uiState.update {
            it.copy(
                selectedPoi = poi,
                cameraCommand = MapCameraCommand(
                    lat = poi.lat,
                    lng = poi.lng,
                    zoom = 19.0
                )
            )
        }
    }

    fun dismissPoiDetail() {
        _uiState.update { it.copy(selectedPoi = null) }
    }

    fun openCreateEditor() {
        val state = _uiState.value
        val defaultSala = if (state.selectedSala == UserSettings.TODAS_LAS_SALAS) {
            state.availableSalas.firstOrNull() ?: Poi.SALA_PUERTO_MONTT
        } else {
            state.selectedSala
        }
        val defaultSentido = if (state.selectedSentido == MainUiState.SENTIDO_TODOS) {
            Poi.SENTIDO_NORTE_SUR
        } else {
            state.selectedSentido
        }
        val loc = state.userLocation

        _uiState.update {
            it.copy(
                isSettingsVisible = false,
                selectedPoi = null,
                editingPoi = Poi(
                    id = UUID.randomUUID().toString(),
                    lugar = "",
                    tipoParada = Poi.CATEGORIAS_CONSOLIDADAS.first(),
                    km = "0",
                    lat = loc.lat,
                    lng = loc.lng,
                    gps = "${loc.lat}, ${loc.lng}",
                    sentido = defaultSentido,
                    sala = defaultSala
                ),
                isEditorVisible = true
            )
        }
    }

    fun openEditEditor(poi: Poi) {
        _uiState.update {
            it.copy(
                selectedPoi = null,
                editingPoi = poi,
                isEditorVisible = true
            )
        }
    }

    fun dismissEditor() {
        _uiState.update {
            it.copy(
                isEditorVisible = false,
                editingPoi = null
            )
        }
    }

    fun savePoi(originalSala: String?, targetSala: String, poi: Poi) {
        viewModelScope.launch {
            val cleanTargetSala = targetSala.trim().ifBlank { Poi.SALA_PUERTO_MONTT }
            val result = repository.upsertPoi(cleanTargetSala, poi)
            if (result.isSuccess) {
                if (!originalSala.isNullOrBlank() &&
                    originalSala != cleanTargetSala &&
                    poi.id.isNotBlank()
                ) {
                    repository.deletePoi(originalSala, poi.id)
                }
                _uiState.update {
                    it.copy(
                        isEditorVisible = false,
                        editingPoi = null,
                        selectedPoi = poi.copy(sala = cleanTargetSala),
                        cameraCommand = MapCameraCommand(lat = poi.lat, lng = poi.lng, zoom = 17.0),
                        statusMessage = "POI guardado en $cleanTargetSala."
                    )
                }
            } else {
                postMessage("Error al guardar POI: ${result.exceptionOrNull()?.message ?: "desconocido"}")
            }
        }
    }

    fun deletePoi(poi: Poi) {
        viewModelScope.launch {
            val result = repository.deletePoi(poi.sala, poi.id)
            if (result.isSuccess) {
                _uiState.update {
                    it.copy(
                        isEditorVisible = false,
                        editingPoi = null,
                        selectedPoi = null,
                        statusMessage = "POI eliminado de ${poi.sala}."
                    )
                }
            } else {
                postMessage("Error al eliminar POI: ${result.exceptionOrNull()?.message ?: "desconocido"}")
            }
        }
    }

    fun setSettingsVisible(visible: Boolean) {
        _uiState.update { it.copy(isSettingsVisible = visible) }
    }

    fun clearCameraCommand() {
        _uiState.update { it.copy(cameraCommand = null) }
    }

    fun clearStatusMessage() {
        _uiState.update { it.copy(statusMessage = null) }
    }

    fun importJsonFromUri(context: Context, uri: Uri, fallbackSala: String) {
        viewModelScope.launch {
            val raw = withContext(Dispatchers.IO) {
                runCatching {
                    context.contentResolver.openInputStream(uri)?.use { stream ->
                        BufferedReader(InputStreamReader(stream)).readText()
                    }
                }.getOrNull()
            }

            if (raw.isNullOrBlank()) {
                postMessage("No se pudo leer el archivo JSON seleccionado.")
                return@launch
            }

            val parsed = runCatching {
                PoiFileSerializer.parseImportJson(raw, fallbackSala)
            }.getOrNull()

            if (parsed.isNullOrEmpty()) {
                postMessage("El JSON no contiene POIs válidos.")
                return@launch
            }

            val result = repository.importPois(parsed)
            if (result.isSuccess) {
                val count = result.getOrDefault(0)
                val rooms = parsed.keys.joinToString(", ")
                postMessage("Importados $count POIs en: $rooms.")
            } else {
                postMessage("Error al importar en Firebase: ${result.exceptionOrNull()?.message ?: "desconocido"}")
            }
        }
    }

    fun exportJsonToUri(context: Context, uri: Uri) {
        viewModelScope.launch {
            val data = _uiState.value.poisBySala
            val content = withContext(Dispatchers.Default) {
                PoiFileSerializer.exportToJson(data)
            }
            val ok = withContext(Dispatchers.IO) {
                runCatching {
                    context.contentResolver.openOutputStream(uri)?.use { stream ->
                        stream.write(content.toByteArray(Charsets.UTF_8))
                    }
                }.isSuccess
            }
            postMessage(
                if (ok) "Exportación JSON completada." else "Error al escribir archivo JSON."
            )
        }
    }

    fun exportKmlToUri(context: Context, uri: Uri) {
        viewModelScope.launch {
            val pois = _uiState.value.filteredPois.ifEmpty {
                _uiState.value.poisBySala.values.flatten()
            }
            val content = withContext(Dispatchers.Default) {
                PoiFileSerializer.exportToKml(pois, "Ruta5-NS POIs")
            }
            val ok = withContext(Dispatchers.IO) {
                runCatching {
                    context.contentResolver.openOutputStream(uri)?.use { stream ->
                        stream.write(content.toByteArray(Charsets.UTF_8))
                    }
                }.isSuccess
            }
            postMessage(
                if (ok) "Exportación KML completada (${pois.size} POIs)." else "Error al escribir archivo KML."
            )
        }
    }

    private fun postMessage(message: String) {
        _uiState.update { it.copy(statusMessage = message) }
    }

    class Factory(
        private val repository: PoiRepository,
        private val preferencesDataStore: PreferencesDataStore
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            if (modelClass.isAssignableFrom(MainViewModel::class.java)) {
                return MainViewModel(repository, preferencesDataStore) as T
            }
            throw IllegalArgumentException("ViewModel desconocido: ${modelClass.name}")
        }
    }
}
