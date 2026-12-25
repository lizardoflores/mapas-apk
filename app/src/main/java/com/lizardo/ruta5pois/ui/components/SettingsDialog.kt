package com.lizardo.ruta5pois.ui.components

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddLocationAlt
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FileUpload
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.lizardo.ruta5pois.data.model.UserSettings

@Composable
fun SettingsDialog(
    currentAlias: String,
    onDismiss: () -> Unit,
    onSaveAlias: (String) -> Unit,
    onCreatePoi: () -> Unit,
    onImportJson: () -> Unit,
    onExportJson: () -> Unit,
    onExportKml: () -> Unit
) {
    var aliasInput by remember(currentAlias) { mutableStateOf(currentAlias) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        title = { Text("Configuración · Ruta5-NS") },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Alias de usuario",
                    style = MaterialTheme.typography.labelLarge
                )
                OutlinedTextField(
                    value = aliasInput,
                    onValueChange = { aliasInput = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    placeholder = { Text("Ej. Lizardo") }
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    UserSettings.PRESET_ALIASES.forEach { preset ->
                        FilterChip(
                            selected = aliasInput == preset,
                            onClick = { aliasInput = preset },
                            label = { Text(preset) }
                        )
                    }
                }
                OutlinedButton(
                    onClick = { onSaveAlias(aliasInput) },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Guardar alias")
                }

                HorizontalDivider()

                Text(
                    text = "Gestión de POIs",
                    style = MaterialTheme.typography.labelLarge
                )
                Button(
                    onClick = onCreatePoi,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Filled.AddLocationAlt, contentDescription = null)
                    Text("  Crear nuevo POI")
                }
                OutlinedButton(
                    onClick = onImportJson,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Filled.FileUpload, contentDescription = null)
                    Text("  Importar archivo .json")
                }

                HorizontalDivider()

                Text(
                    text = "Exportación",
                    style = MaterialTheme.typography.labelLarge
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onExportJson,
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Filled.Download, contentDescription = null)
                        Text("  .json")
                    }
                    OutlinedButton(
                        onClick = onExportKml,
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Filled.Download, contentDescription = null)
                        Text("  .kml")
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Cerrar")
            }
        }
    )
}
