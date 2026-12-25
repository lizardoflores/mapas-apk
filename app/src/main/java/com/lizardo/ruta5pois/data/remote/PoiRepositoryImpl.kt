package com.lizardo.ruta5pois.data.remote

import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.lizardo.ruta5pois.data.local.PreferencesDataStore
import com.lizardo.ruta5pois.data.model.Poi
import com.lizardo.ruta5pois.domain.repository.PoiRepository
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.util.UUID

class PoiRepositoryImpl(
    private val database: FirebaseDatabase,
    private val preferencesDataStore: PreferencesDataStore
) : PoiRepository {

    private val rootRef = database.reference

    override fun observeAllRooms(): Flow<Map<String, List<Poi>>> = callbackFlow {
        val cacheJob = launch {
            val cached = preferencesDataStore.getCachedPois()
            if (cached.isNotEmpty()) {
                trySend(cached)
            }
        }

        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                val result = linkedMapOf<String, List<Poi>>()
                for (roomSnapshot in snapshot.children) {
                    val salaName = roomSnapshot.key ?: continue
                    val pois = parseRoomPois(salaName, roomSnapshot)
                    if (pois.isNotEmpty()) {
                        result[salaName] = pois
                    } else if (roomSnapshot.hasChildren()) {
                        val nested = roomSnapshot.child("pois")
                        if (nested.exists()) {
                            result[salaName] = parseRoomPois(salaName, nested)
                        }
                    }
                }
                trySend(result)
                launch { preferencesDataStore.saveCachedPois(result) }
            }

            override fun onCancelled(error: DatabaseError) {
            }
        }

        rootRef.addValueEventListener(listener)

        awaitClose {
            cacheJob.cancel()
            rootRef.removeEventListener(listener)
        }
    }

    override suspend fun upsertPoi(sala: String, poi: Poi): Result<Unit> = runCatching {
        val cleanSala = sala.trim().ifBlank { Poi.SALA_PUERTO_MONTT }
        val finalId = poi.id.trim().ifBlank { UUID.randomUUID().toString() }
        val normalized = poi.copy(
            id = finalId,
            sala = cleanSala,
            gps = poi.gps.ifBlank { "${poi.lat}, ${poi.lng}" }
        )
        rootRef.child(cleanSala)
            .child(finalId)
            .setValue(normalized.toFirebaseMap())
            .await()
    }

    override suspend fun deletePoi(sala: String, poiId: String): Result<Unit> = runCatching {
        val cleanSala = sala.trim()
        require(cleanSala.isNotBlank() && poiId.isNotBlank()) { "Sala o ID inválido." }
        rootRef.child(cleanSala)
            .child(poiId)
            .removeValue()
            .await()
    }

    override suspend fun importPois(poisBySala: Map<String, List<Poi>>): Result<Int> = runCatching {
        val updates = hashMapOf<String, Any>()
        var count = 0
        for ((rawSala, pois) in poisBySala) {
            val sala = rawSala.trim().ifBlank { Poi.SALA_PUERTO_MONTT }
            for (poi in pois) {
                val id = poi.id.trim().ifBlank { UUID.randomUUID().toString() }
                val normalized = poi.copy(
                    id = id,
                    sala = sala,
                    gps = poi.gps.ifBlank { "${poi.lat}, ${poi.lng}" }
                )
                updates["$sala/$id"] = normalized.toFirebaseMap()
                count++
            }
        }
        if (updates.isNotEmpty()) {
            rootRef.updateChildren(updates).await()
        }
        count
    }

    private fun parseRoomPois(salaName: String, container: DataSnapshot): List<Poi> {
        val list = mutableListOf<Poi>()
        for (child in container.children) {
            if (!child.hasChildren()) continue
            val lat = child.child("lat").value.toDoubleSafe()
            val lng = child.child("lng").value.toDoubleSafe()
            if (lat == 0.0 && lng == 0.0) continue

            val id = child.child("id").getValue(String::class.java)?.takeIf { it.isNotBlank() }
                ?: child.key.orEmpty()
            val lugar = child.child("lugar").getValue(String::class.java).orEmpty()
            val tipoParada = child.child("tipoParada").getValue(String::class.java)
                ?.takeIf { it.isNotBlank() }
                ?: "Estación de servicio"
            val km = child.child("km").value?.toString().orEmpty().ifBlank { "0" }
            val gps = child.child("gps").getValue(String::class.java)
                ?.takeIf { it.isNotBlank() }
                ?: "$lat, $lng"
            val sentido = child.child("sentido").getValue(String::class.java)
                ?.takeIf { it.isNotBlank() }
                ?: Poi.SENTIDO_NORTE_SUR

            list.add(
                Poi(
                    id = id,
                    lugar = lugar,
                    tipoParada = tipoParada,
                    km = km,
                    lat = lat,
                    lng = lng,
                    gps = gps,
                    sentido = sentido,
                    sala = salaName
                )
            )
        }
        return list.sortedBy { it.km.replace(",", ".").toDoubleOrNull() ?: Double.MAX_VALUE }
    }

    private fun Any?.toDoubleSafe(): Double = when (this) {
        is Double -> this
        is Long -> this.toDouble()
        is Int -> this.toDouble()
        is String -> this.replace(",", ".").toDoubleOrNull() ?: 0.0
        else -> 0.0
    }
}
