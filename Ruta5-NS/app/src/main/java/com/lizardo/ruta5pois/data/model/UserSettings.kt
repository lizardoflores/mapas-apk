package com.lizardo.ruta5pois.data.model

data class UserSettings(
    val userAlias: String = "Lizardo",
    val activeSala: String = TODAS_LAS_SALAS,
    val mapLayer: MapLayerType = MapLayerType.OSM_STANDARD
) {
    companion object {
        const val TODAS_LAS_SALAS = "TODAS"
        val PRESET_ALIASES = listOf("Lizardo", "Caroli", "Joaquín", "Alonso")
    }
}
