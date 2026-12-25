package com.lizardo.ruta5pois.domain.repository

import com.lizardo.ruta5pois.data.model.Poi
import kotlinx.coroutines.flow.Flow

interface PoiRepository {
    fun observeAllRooms(): Flow<Map<String, List<Poi>>>
    suspend fun upsertPoi(sala: String, poi: Poi): Result<Unit>
    suspend fun deletePoi(sala: String, poiId: String): Result<Unit>
    suspend fun importPois(poisBySala: Map<String, List<Poi>>): Result<Int>
}
