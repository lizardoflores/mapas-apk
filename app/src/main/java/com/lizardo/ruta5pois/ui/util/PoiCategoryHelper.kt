package com.lizardo.ruta5pois.ui.util

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Attractions
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Landscape
import androidx.compose.material.icons.filled.LocalGasStation
import androidx.compose.material.icons.filled.LocalParking
import androidx.compose.material.icons.filled.Place
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector

object PoiCategoryHelper {

    fun colorFor(tipoParada: String): Color = when (tipoParada.trim().lowercase()) {
        "estación de servicio", "estacion de servicio", "bencinera" -> Color(0xFF1E88E5)
        "área de descanso", "area de descanso" -> Color(0xFF2E7D32)
        "área de servicios generales", "area de servicios generales" -> Color(0xFFEF6C00)
        "atracción turistica", "atraccion turistica", "atracción turística" -> Color(0xFF8E24AA)
        "mirador" -> Color(0xFF00897B)
        else -> Color(0xFF546E7A)
    }

    fun colorIntFor(tipoParada: String): Int = colorFor(tipoParada).toArgb()

    fun iconFor(tipoParada: String): ImageVector = when (tipoParada.trim().lowercase()) {
        "estación de servicio", "estacion de servicio", "bencinera" -> Icons.Filled.LocalGasStation
        "área de descanso", "area de descanso" -> Icons.Filled.LocalParking
        "área de servicios generales", "area de servicios generales" -> Icons.Filled.Build
        "atracción turistica", "atraccion turistica", "atracción turística" -> Icons.Filled.Attractions
        "mirador" -> Icons.Filled.Landscape
        else -> Icons.Filled.Place
    }

    fun shortLabelFor(tipoParada: String): String = when (tipoParada.trim().lowercase()) {
        "estación de servicio", "estacion de servicio", "bencinera" -> "Combustible"
        "área de descanso", "area de descanso" -> "Descanso"
        "área de servicios generales", "area de servicios generales" -> "Servicios"
        "atracción turistica", "atraccion turistica", "atracción turística" -> "Turismo"
        "mirador" -> "Mirador"
        else -> tipoParada.ifBlank { "Otro" }
    }
}
