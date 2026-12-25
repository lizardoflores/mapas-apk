package com.lizardo.ruta5pois

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import com.lizardo.ruta5pois.ui.screen.MainScreen
import com.lizardo.ruta5pois.ui.theme.Ruta5NSTheme
import com.lizardo.ruta5pois.ui.util.LocationHelper
import com.lizardo.ruta5pois.ui.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val app = application as Ruta5App
        val factory = MainViewModel.Factory(
            repository = app.poiRepository,
            preferencesDataStore = app.preferencesDataStore
        )

        setContent {
            Ruta5NSTheme {
                val vm: MainViewModel = viewModel(factory = factory)

                val permissionLauncher = rememberLauncherForActivityResult(
                    contract = ActivityResultContracts.RequestMultiplePermissions()
                ) {
                    vm.refreshUserLocation(this@MainActivity, centerMap = false)
                }

                LaunchedEffect(Unit) {
                    if (LocationHelper.hasLocationPermission(this@MainActivity)) {
                        vm.refreshUserLocation(this@MainActivity, centerMap = false)
                    } else {
                        permissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                            )
                        )
                    }
                }

                MainScreen(viewModel = vm)
            }
        }
    }
}
