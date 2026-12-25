package com.lizardo.ruta5pois.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.lizardo.ruta5pois.data.model.Poi

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PoiEditorSheet(
    initialPoi: Poi,
    availableSalas: List<String>,
    availableCategories: List<String>,
    isExisting: Boolean,
    onDismiss: () -> Unit,
    onSave: (originalSala: String?, targetSala: String, poi: Poi) -> Unit,
    onDelete: (Poi) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var sala by remember(initialPoi) {
        mutableStateOf(initialPoi.sala.ifBlank { availableSalas.firstOrNull() ?: Poi.SALA_PUERTO_MONTT })
    }
    var lugar by remember(initialPoi) { mutableStateOf(initialPoi.lugar) }
    var tipoParada by remember(initialPoi) { mutableStateOf(initialPoi.tipoParada) }
    var km by remember(initialPoi) { mutableStateOf(initialPoi.km) }
    var latText by remember(initialPoi) { mutableStateOf(initialPoi.lat.toString()) }
    var lngText by remember(initialPoi) { mutableStateOf(initialPoi.lng.toString()) }
    var sentido by remember(initialPoi) { mutableStateOf(initialPoi.sentido) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    var salaExpanded by remember { mutableStateOf(false) }
    var catExpanded by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = if (isExisting) "Editar Punto de Interés" else "Nuevo Punto de Interés",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )

            ExposedDropdownMenuBox(
                expanded = salaExpanded,
                onExpandedChange = { salaExpanded = it }
            ) {
                OutlinedTextField(
                    value = sala,
                    onValueChange = { sala = it },
                    label = { Text("Sala") },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = salaExpanded) },
                    modifier = Modifier
                        .menuAnchor()
                        .fillMaxWidth(),
                    singleLine = true
                )
                ExposedDropdownMenu(
                    expanded = salaExpanded,
                    onDismissRequest = { salaExpanded = false }
                ) {
                    availableSalas.forEach { option ->
                        DropdownMenuItem(
                            text = { Text(option) },
                            onClick = {
                                sala = option
                                salaExpanded = false
                            }
                        )
                    }
                }
            }

            OutlinedTextField(
                value = lugar,
                onValueChange = { lugar = it },
                label = { Text("Lugar") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

            ExposedDropdownMenuBox(
                expanded = catExpanded,
                onExpandedChange = { catExpanded = it }
            ) {
                OutlinedTextField(
                    value = tipoParada,
                    onValueChange = { tipoParada = it },
                    label = { Text("Tipo de parada") },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = catExpanded) },
                    modifier = Modifier
                        .menuAnchor()
                        .fillMaxWidth(),
                    singleLine = true
                )
                ExposedDropdownMenu(
                    expanded = catExpanded,
                    onDismissRequest = { catExpanded = false }
                ) {
                    availableCategories.forEach { option ->
                        DropdownMenuItem(
                            text = { Text(option) },
                            onClick = {
                                tipoParada = option
                                catExpanded = false
                            }
                        )
                    }
                }
            }

            OutlinedTextField(
                value = km,
                onValueChange = { km = it },
                label = { Text("Kilómetro (ej. 125 o 0)") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = latText,
                    onValueChange = { latText = it },
                    label = { Text("Latitud") },
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
                OutlinedTextField(
                    value = lngText,
                    onValueChange = { lngText = it },
                    label = { Text("Longitud") },
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
            }

            Text(
                text = "Sentido",
                style = MaterialTheme.typography.labelLarge
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = sentido == Poi.SENTIDO_NORTE_SUR,
                    onClick = { sentido = Poi.SENTIDO_NORTE_SUR },
                    label = { Text(Poi.SENTIDO_NORTE_SUR) }
                )
                FilterChip(
                    selected = sentido == Poi.SENTIDO_SUR_NORTE,
                    onClick = { sentido = Poi.SENTIDO_SUR_NORTE },
                    label = { Text(Poi.SENTIDO_SUR_NORTE) }
                )
            }

            if (errorMessage != null) {
                Text(
                    text = errorMessage.orEmpty(),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp, bottom = 24.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (isExisting) {
                    OutlinedButton(
                        onClick = { confirmDelete = true },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Eliminar", color = MaterialTheme.colorScheme.error)
                    }
                } else {
                    OutlinedButton(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Cancelar")
                    }
                }

                Button(
                    onClick = {
                        val parsedLat = latText.replace(",", ".").toDoubleOrNull()
                        val parsedLng = lngText.replace(",", ".").toDoubleOrNull()
                        when {
                            lugar.isBlank() -> errorMessage = "Ingrese el nombre del lugar."
                            parsedLat == null || parsedLng == null -> errorMessage = "Coordenadas inválidas."
                            else -> {
                                errorMessage = null
                                val updated = initialPoi.copy(
                                    lugar = lugar.trim(),
                                    tipoParada = tipoParada.trim().ifBlank { "Otro" },
                                    km = km.trim().ifBlank { "0" },
                                    lat = parsedLat,
                                    lng = parsedLng,
                                    gps = "$parsedLat, $parsedLng",
                                    sentido = sentido,
                                    sala = sala.trim()
                                )
                                onSave(
                                    if (isExisting) initialPoi.sala else null,
                                    sala.trim(),
                                    updated
                                )
                            }
                        }
                    },
                    modifier = Modifier.weight(1f)
                ) {
                    Text("Guardar")
                }
            }
        }
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Eliminar POI") },
            text = { Text("Se eliminará \"${initialPoi.lugar}\" de la sala ${initialPoi.sala}.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    onDelete(initialPoi)
                }) {
                    Text("Eliminar", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) {
                    Text("Cancelar")
                }
            }
        )
    }
}
