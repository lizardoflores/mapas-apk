package com.lizardo.ruta5pois.data.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull

@Serializable
data class Poi(
    val id: String = "",
    val lugar: String = "",
    val tipoParada: String = "Estación de servicio",
    val km: String = "0",
    val lat: Double = 0.0,
    val lng: Double = 0.0,
    val gps: String = "",
    val sentido: String = SENTIDO_NORTE_SUR,
    val sala: String = ""
) {
    fun toFirebaseMap(): Map<String, Any> {
        val normalizedGps = gps.ifBlank { "${lat}, ${lng}" }
        return mapOf(
            "id" to id,
            "lugar" to lugar,
            "tipoParada" to tipoParada,
            "km" to parseKmForFirebase(km),
            "lat" to lat,
            "lng" to lng,
            "gps" to normalizedGps,
            "sentido" to sentido
        )
    }

    companion object {
        const val SENTIDO_NORTE_SUR = "Norte-Sur"
        const val SENTIDO_SUR_NORTE = "Sur-Norte"

        const val SALA_PUERTO_MONTT = "Hacia Puerto Montt"
        const val SALA_LA_SERENA = "Hacia La Serena"

        val DEFAULT_SALAS = listOf(SALA_PUERTO_MONTT, SALA_LA_SERENA)

        val CATEGORIAS_CONSOLIDADAS = listOf(
            "Estación de servicio",
            "Área de descanso",
            "Área de servicios generales",
            "Atracción turistica",
            "Mirador",
            "Otro"
        )

        fun parseKmForFirebase(raw: String): Any {
            val cleaned = raw.trim().replace(",", ".")
            val numeric = cleaned.toDoubleOrNull()
            return if (numeric != null && !cleaned.equals("0", ignoreCase = true)) {
                numeric
            } else if (cleaned == "0") {
                0
            } else {
                raw.trim()
            }
        }

        fun formatKmElement(element: JsonElement?): String {
            if (element !is JsonPrimitive) return "0"
            return element.doubleOrNull?.let { d ->
                if (d % 1.0 == 0.0) d.toLong().toString() else d.toString()
            } ?: element.contentOrNull.orEmpty()
        }
    }
}
