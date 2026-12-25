package com.lizardo.ruta5pois.ui.map

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.lizardo.ruta5pois.data.model.MapLayerType
import com.lizardo.ruta5pois.data.model.Poi
import com.lizardo.ruta5pois.ui.util.GeoPointData
import com.lizardo.ruta5pois.ui.util.PoiCategoryHelper
import com.lizardo.ruta5pois.ui.viewmodel.MapCameraCommand
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker

@Composable
fun OsmMapView(
    pois: List<Poi>,
    mapLayer: MapLayerType,
    userLocation: GeoPointData,
    selectedPoi: Poi?,
    cameraCommand: MapCameraCommand?,
    onMarkerClick: (Poi) -> Unit,
    onCameraCommandConsumed: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val mapView = remember {
        MapView(context).apply {
            setMultiTouchControls(true)
            isTilesScaledToDpi = true
            minZoomLevel = 4.0
            maxZoomLevel = 20.0
            controller.setZoom(11.0)
            controller.setCenter(GeoPoint(userLocation.lat, userLocation.lng))
            setTileSource(mapLayer.toTileSource())
        }
    }

    DisposableEffect(lifecycleOwner, mapView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> mapView.onResume()
                Lifecycle.Event.ON_PAUSE -> mapView.onPause()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            mapView.onDetach()
        }
    }

    LaunchedEffect(mapLayer) {
        mapView.setTileSource(mapLayer.toTileSource())
        mapView.invalidate()
    }

    LaunchedEffect(cameraCommand?.requestId) {
        if (cameraCommand != null) {
            val target = GeoPoint(cameraCommand.lat, cameraCommand.lng)
            mapView.controller.animateTo(target, cameraCommand.zoom, 650L)
            onCameraCommandConsumed()
        }
    }

    AndroidView(
        factory = { mapView },
        modifier = modifier,
        update = { view ->
            view.overlays.clear()

            val userMarker = Marker(view).apply {
                position = GeoPoint(userLocation.lat, userLocation.lng)
                title = "Mi ubicación"
                setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_CENTER)
                icon = createUserDotDrawable(context)
                setOnMarkerClickListener { _, _ -> true }
            }
            view.overlays.add(userMarker)

            for (poi in pois) {
                val isSelected = selectedPoi?.id == poi.id && selectedPoi.sala == poi.sala
                val marker = Marker(view).apply {
                    position = GeoPoint(poi.lat, poi.lng)
                    title = poi.lugar
                    snippet = "${poi.tipoParada} · Km ${poi.km} (${poi.sentido})"
                    setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
                    icon = createPinDrawable(
                        context = context,
                        colorInt = PoiCategoryHelper.colorIntFor(poi.tipoParada),
                        isSelected = isSelected
                    )
                    setOnMarkerClickListener { _, _ ->
                        onMarkerClick(poi)
                        true
                    }
                }
                view.overlays.add(marker)
            }

            view.invalidate()
        }
    )
}

private fun createPinDrawable(
    context: Context,
    colorInt: Int,
    isSelected: Boolean
): Drawable {
    val scale = if (isSelected) 1.3f else 1.0f
    val width = (42 * scale).toInt()
    val height = (54 * scale).toInt()
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)

    val cx = width / 2f
    val r = width * 0.38f
    val cy = r + 3f

    val path = Path().apply {
        addCircle(cx, cy, r, Path.Direction.CW)
        moveTo(cx - r * 0.65f, cy + r * 0.55f)
        lineTo(cx, height - 3f)
        lineTo(cx + r * 0.65f, cy + r * 0.55f)
        close()
    }

    val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = colorInt
        style = Paint.Style.FILL
    }
    canvas.drawPath(path, fillPaint)

    val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = if (isSelected) android.graphics.Color.BLACK else android.graphics.Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = if (isSelected) 4.5f else 3f
    }
    canvas.drawPath(path, strokePaint)

    val centerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.WHITE
        style = Paint.Style.FILL
    }
    canvas.drawCircle(cx, cy, r * 0.34f, centerPaint)

    return BitmapDrawable(context.resources, bitmap)
}

private fun createUserDotDrawable(context: Context): Drawable {
    val size = 36
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val c = size / 2f

    val halo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.argb(70, 21, 101, 192)
        style = Paint.Style.FILL
    }
    canvas.drawCircle(c, c, c, halo)

    val border = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.WHITE
        style = Paint.Style.FILL
    }
    canvas.drawCircle(c, c, c * 0.56f, border)

    val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.rgb(21, 101, 192)
        style = Paint.Style.FILL
    }
    canvas.drawCircle(c, c, c * 0.42f, dot)

    return BitmapDrawable(context.resources, bitmap)
}
