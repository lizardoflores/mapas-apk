package com.lizardo.ruta5pois.ui.screen

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.lizardo.ruta5pois.data.model.Poi
import com.lizardo.ruta5pois.data.model.UserSettings
import com.lizardo.ruta5pois.ui.components.FilterBar
import com.lizardo.ruta5pois.ui.components.MapLayerSelector
import com.lizardo.ruta5pois.ui.components.PoiDetailCard
import com.lizardo.ruta5pois.ui.components.PoiEditorSheet
import com.lizardo.ruta5pois.ui.components.PoiListPanel
import com.lizardo.ruta5pois.ui.components.SettingsDialog
import com.lizardo.ruta5pois.ui.map.OsmMapView
import com.lizardo.ruta5pois.ui.viewmodel.MainViewModel

@Composable
fun MainScreen(viewModel: MainViewModel) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }

    val importJsonLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val fallbackSala = if (state.selectedSala == UserSettings.TODAS_LAS_SALAS) {
                state.availableSalas.firstOrNull() ?: Poi.SALA_PUERTO_MONTT
            } else {
                state.selectedSala
            }
            viewModel.importJsonFromUri(context, uri, fallbackSala)
            viewModel.setSettingsVisible(false)
        }
    }

    val exportJsonLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            viewModel.exportJsonToUri(context, uri)
            viewModel.setSettingsVisible(false)
        }
    }

    val exportKmlLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/vnd.google-earth.kml+xml")
    ) { uri ->
        if (uri != null) {
            viewModel.exportKmlToUri(context, uri)
            viewModel.setSettingsVisible(false)
        }
    }

    LaunchedEffect(state.statusMessage) {
        val msg = state.statusMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearStatusMessage()
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        containerColor = MaterialTheme.colorScheme.background
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            FilterBar(
                availableSalas = state.availableSalas,
                selectedSala = state.selectedSala,
                availableCategories = state.availableCategories,
                selectedCategory = state.selectedCategory,
                selectedSentido = state.selectedSentido,
                searchQuery = state.searchQuery,
                onSalaSelected = viewModel::selectSala,
                onCategorySelected = viewModel::selectCategory,
                onSentidoSelected = viewModel::selectSentido,
                onSearchQueryChange = viewModel::updateSearchQuery,
                onOpenSettings = { viewModel.setSettingsVisible(true) }
            )

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxSize()
            ) {
                OsmMapView(
                    pois = state.filteredPois,
                    mapLayer = state.userSettings.mapLayer,
                    userLocation = state.userLocation,
                    selectedPoi = state.selectedPoi,
                    cameraCommand = state.cameraCommand,
                    onMarkerClick = viewModel::onMarkerSelected,
                    onCameraCommandConsumed = viewModel::clearCameraCommand,
                    modifier = Modifier.fillMaxSize()
                )

                Column(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    MapLayerSelector(
                        selectedLayer = state.userSettings.mapLayer,
                        onLayerSelected = viewModel::selectMapLayer
                    )
                    SmallFloatingActionButton(
                        onClick = { viewModel.refreshUserLocation(context, centerMap = true) },
                        containerColor = MaterialTheme.colorScheme.surface,
                        contentColor = MaterialTheme.colorScheme.primary,
                        elevation = FloatingActionButtonDefaults.elevation(defaultElevation = 3.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.MyLocation,
                            contentDescription = "Centrar en mi ubicación"
                        )
                    }
                }

                val selectedPoi = state.selectedPoi
                if (selectedPoi != null && !state.isEditorVisible) {
                    PoiDetailCard(
                        poi = selectedPoi,
                        onDismiss = viewModel::dismissPoiDetail,
                        onEdit = viewModel::openEditEditor,
                        onDelete = viewModel::deletePoi,
                        onCenter = viewModel::onPoiSelectedFromList,
                        modifier = Modifier.align(Alignment.BottomCenter)
                    )
                }
            }

            PoiListPanel(
                pois = state.filteredPois,
                selectedPoi = state.selectedPoi,
                onPoiClick = viewModel::onPoiSelectedFromList,
                onEditClick = viewModel::openEditEditor
            )
        }
    }

    if (state.isSettingsVisible) {
        SettingsDialog(
            currentAlias = state.userSettings.userAlias,
            onDismiss = { viewModel.setSettingsVisible(false) },
            onSaveAlias = viewModel::updateUserAlias,
            onCreatePoi = viewModel::openCreateEditor,
            onImportJson = {
                importJsonLauncher.launch(arrayOf("application/json", "text/plain"))
            },
            onExportJson = {
                exportJsonLauncher.launch("ruta5-ns-pois.json")
            },
            onExportKml = {
                exportKmlLauncher.launch("ruta5-ns-pois.kml")
            }
        )
    }

    val editingPoi = state.editingPoi
    if (state.isEditorVisible && editingPoi != null) {
        val existsInDb = state.poisBySala[editingPoi.sala]?.any { it.id == editingPoi.id } == true
        PoiEditorSheet(
            initialPoi = editingPoi,
            availableSalas = state.availableSalas,
            availableCategories = state.availableCategories,
            isExisting = existsInDb,
            onDismiss = viewModel::dismissEditor,
            onSave = viewModel::savePoi,
            onDelete = viewModel::deletePoi
        )
    }
}
