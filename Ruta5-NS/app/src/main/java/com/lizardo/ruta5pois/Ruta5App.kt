package com.lizardo.ruta5pois

import android.app.Application
import com.lizardo.ruta5pois.data.local.PreferencesDataStore
import com.lizardo.ruta5pois.data.remote.FirebaseProvider
import com.lizardo.ruta5pois.data.remote.PoiRepositoryImpl
import com.lizardo.ruta5pois.domain.repository.PoiRepository
import org.osmdroid.config.Configuration
import java.io.File

class Ruta5App : Application() {

    lateinit var preferencesDataStore: PreferencesDataStore
        private set

    lateinit var poiRepository: PoiRepository
        private set

    override fun onCreate() {
        super.onCreate()

        val osmConfig = Configuration.getInstance()
        osmConfig.userAgentValue = "${BuildConfig.APPLICATION_ID}/${BuildConfig.VERSION_NAME}"
        osmConfig.osmdroidBasePath = File(filesDir, "osmdroid")
        osmConfig.osmdroidTileCache = File(cacheDir, "osmdroid/tiles")

        val database = FirebaseProvider.initialize(this)
        preferencesDataStore = PreferencesDataStore(this)
        poiRepository = PoiRepositoryImpl(
            database = database,
            preferencesDataStore = preferencesDataStore
        )
    }
}
