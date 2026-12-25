package com.lizardo.ruta5pois.data.local

import com.lizardo.ruta5pois.data.model.Poi
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.util.UUID

object PoiFileSerializer {

    private val prettyJson = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    fun parseImportJson(rawJson: String, fallbackSala: String): Map<String, List<Poi>> {
        val root = prettyJson.parseToJsonElement(rawJson)
        val result = linkedMapOf<String, MutableList<Poi>>()

        when (root) {
            is JsonArray -> {
                val targetSala = fallbackSala.ifBlank { Poi.SALA_PUERTO_MONTT }
                val list = result.getOrPut(targetSala) { mutableListOf() }
                root.forEach { elem ->
                    parseSinglePoi(elem, targetSala)?.let { list.add(it) }
                }
            }

            is JsonObject -> {
                if (root.containsKey("lat") && root.containsKey("lng")) {
                    val targetSala = fallbackSala.ifBlank { Poi.SALA_PUERTO_MONTT }
                    parseSinglePoi(root, targetSala)?.let {
                        result.getOrPut(targetSala) { mutableListOf() }.add(it)
                    }
                } else {
                    for ((salaKey, value) in root) {
                        val list = result.getOrPut(salaKey) { mutableListOf() }
                        when (value) {
                            is JsonArray -> value.forEach { item ->
                                parseSinglePoi(item, salaKey)?.let { list.add(it) }
                            }
                            is JsonObject -> value.values.forEach { item ->
                                parseSinglePoi(item, salaKey)?.let { list.add(it) }
                            }
                            else -> Unit
                        }
                    }
                }
            }

            else -> Unit
        }

        return result.filterValues { it.isNotEmpty() }
    }

    private fun parseSinglePoi(element: JsonElement, defaultSala: String): Poi? {
        val obj = runCatching { element.jsonObject }.getOrNull() ?: return null
        val lat = obj["lat"]?.jsonPrimitive?.doubleOrNull
            ?: obj["lat"]?.jsonPrimitive?.contentOrNull?.replace(",", ".")?.toDoubleOrNull()
            ?: return null
        val lng = obj["lng"]?.jsonPrimitive?.doubleOrNull
            ?: obj["lng"]?.jsonPrimitive?.contentOrNull?.replace(",", ".")?.toDoubleOrNull()
            ?: return null

        val id = obj["id"]?.jsonPrimitive?.contentOrNull?.takeIf { it.isNotBlank() }
            ?: UUID.randomUUID().toString()
        val lugar = obj["lugar"]?.jsonPrimitive?.contentOrNull.orEmpty()
        val tipoParada = obj["tipoParada"]?.jsonPrimitive?.contentOrNull
            ?.takeIf { it.isNotBlank() }
            ?: "Estación de servicio"
        val km = Poi.formatKmElement(obj["km"])
        val gps = obj["gps"]?.jsonPrimitive?.contentOrNull
            ?.takeIf { it.isNotBlank() }
            ?: "$lat, $lng"
        val sentido = obj["sentido"]?.jsonPrimitive?.contentOrNull
            ?.takeIf { it.isNotBlank() }
            ?: Poi.SENTIDO_NORTE_SUR
        val sala = obj["sala"]?.jsonPrimitive?.contentOrNull
            ?.takeIf { it.isNotBlank() }
            ?: defaultSala

        return Poi(
            id = id,
            lugar = lugar,
            tipoParada = tipoParada,
            km = km,
            lat = lat,
            lng = lng,
            gps = gps,
            sentido = sentido,
            sala = sala
        )
    }

    fun exportToJson(poisBySala: Map<String, List<Poi>>): String {
        val root = buildJsonObject {
            for ((sala, pois) in poisBySala) {
                put(sala, buildJsonArray {
                    for (poi in pois) {
                        add(buildJsonObject {
                            put("id", poi.id)
                            put("lugar", poi.lugar)
                            put("tipoParada", poi.tipoParada)
                            val kmNum = poi.km.replace(",", ".").toDoubleOrNull()
                            if (kmNum != null) {
                                put("km", if (kmNum % 1.0 == 0.0) JsonPrimitive(kmNum.toLong()) else JsonPrimitive(kmNum))
                            } else {
                                put("km", poi.km)
                            }
                            put("lat", poi.lat)
                            put("lng", poi.lng)
                            put("gps", poi.gps.ifBlank { "${poi.lat}, ${poi.lng}" })
                            put("sentido", poi.sentido)
                        })
                    }
                })
            }
        }
        return prettyJson.encodeToString(root)
    }

    fun exportToKml(pois: List<Poi>, documentName: String = "Ruta5-NS POIs"): String {
        val sb = StringBuilder()
        sb.appendLine("""<?xml version="1.0" encoding="UTF-8"?>""")
        sb.appendLine("""<kml xmlns="http://www.opengis.net/kml/2.2">""")
        sb.appendLine("  <Document>")
        sb.appendLine("    <name>${escapeXml(documentName)}</name>")

        for (poi in pois) {
            val desc = buildString {
                append("Sala: ${poi.sala}\n")
                append("Tipo: ${poi.tipoParada}\n")
                append("Km: ${poi.km}\n")
                append("Sentido: ${poi.sentido}\n")
                append("GPS: ${poi.gps.ifBlank { "${poi.lat}, ${poi.lng}" }}")
            }
            sb.appendLine("    <Placemark>")
            sb.appendLine("      <name>${escapeXml(poi.lugar)}</name>")
            sb.appendLine("      <description>${escapeXml(desc)}</description>")
            sb.appendLine("      <Point>")
            sb.appendLine("        <coordinates>${poi.lng},${poi.lat},0</coordinates>")
            sb.appendLine("      </Point>")
            sb.appendLine("    </Placemark>")
        }

        sb.appendLine("  </Document>")
        sb.appendLine("</kml>")
        return sb.toString()
    }

    private fun escapeXml(input: String): String {
        return input
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&apos;")
    }
}
