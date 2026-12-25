package com.lizardo.ruta5pois.ui.util

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.tasks.await

data class GeoPointData(
    val lat: Double,
    val lng: Double,
    val isFallback: Boolean = false
)

object LocationHelper {
    const val FALLBACK_LAT = -33.495
    const val FALLBACK_LNG = -70.713

    val FALLBACK_POINT = GeoPointData(
        lat = FALLBACK_LAT,
        lng = FALLBACK_LNG,
        isFallback = true
    )

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(
            context, Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(
            context, Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    @SuppressLint("MissingPermission")
    suspend fun getCurrentLocation(context: Context): GeoPointData {
        if (!hasLocationPermission(context)) return FALLBACK_POINT

        val fusedClient = LocationServices.getFusedLocationProviderClient(context)

        val current: Location? = runCatching {
            val tokenSource = CancellationTokenSource()
            fusedClient.getCurrentLocation(
                Priority.PRIORITY_HIGH_ACCURACY,
                tokenSource.token
            ).await()
        }.getOrNull()

        if (current != null) {
            return GeoPointData(lat = current.latitude, lng = current.longitude, isFallback = false)
        }

        val lastFused: Location? = runCatching { fusedClient.lastLocation.await() }.getOrNull()
        if (lastFused != null) {
            return GeoPointData(lat = lastFused.latitude, lng = lastFused.longitude, isFallback = false)
        }

        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        val bestNative = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        ).mapNotNull { provider ->
            runCatching { lm?.getLastKnownLocation(provider) }.getOrNull()
        }.maxByOrNull { it.time }

        return if (bestNative != null) {
            GeoPointData(lat = bestNative.latitude, lng = bestNative.longitude, isFallback = false)
        } else {
            FALLBACK_POINT
        }
    }
}
