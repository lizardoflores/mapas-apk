package com.lizardo.ruta5pois.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.lizardo.ruta5pois.data.model.MapLayerType
import com.lizardo.ruta5pois.data.model.Poi
import com.lizardo.ruta5pois.data.model.UserSettings
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "ruta5_ns_prefs")

class PreferencesDataStore(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private object Keys {
        val USER_ALIAS = stringPreferencesKey("user_alias")
        val ACTIVE_SALA = stringPreferencesKey("active_sala")
        val MAP_LAYER = stringPreferencesKey("map_layer")
        val CACHED_POIS_JSON = stringPreferencesKey("cached_pois_json")
    }

    val userSettings: Flow<UserSettings> = context.dataStore.data.map { prefs ->
        UserSettings(
            userAlias = prefs[Keys.USER_ALIAS] ?: "Lizardo",
            activeSala = prefs[Keys.ACTIVE_SALA] ?: UserSettings.TODAS_LAS_SALAS,
            mapLayer = MapLayerType.fromId(prefs[Keys.MAP_LAYER])
        )
    }

    suspend fun setUserAlias(alias: String) {
        context.dataStore.edit { it[Keys.USER_ALIAS] = alias.trim().ifBlank { "Lizardo" } }
    }

    suspend fun setActiveSala(sala: String) {
        context.dataStore.edit { it[Keys.ACTIVE_SALA] = sala }
    }

    suspend fun setMapLayer(layer: MapLayerType) {
        context.dataStore.edit { it[Keys.MAP_LAYER] = layer.id }
    }

    suspend fun saveCachedPois(poisBySala: Map<String, List<Poi>>) {
        val encoded = runCatching { json.encodeToString(poisBySala) }.getOrNull() ?: return
        context.dataStore.edit { it[Keys.CACHED_POIS_JSON] = encoded }
    }

    suspend fun getCachedPois(): Map<String, List<Poi>> {
        val raw = context.dataStore.data.first()[Keys.CACHED_POIS_JSON] ?: return emptyMap()
        return runCatching { json.decodeFromString<Map<String, List<Poi>>>(raw) }
            .getOrDefault(emptyMap())
    }
}
