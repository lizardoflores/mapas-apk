package com.lizardo.ruta5pois.data.model

import org.osmdroid.tileprovider.tilesource.ITileSource
import org.osmdroid.tileprovider.tilesource.OnlineTileSourceBase
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.tileprovider.tilesource.XYTileSource
import org.osmdroid.util.MapTileIndex

enum class MapLayerType(
    val id: String,
    val displayName: String
) {
    OSM_STANDARD("osm_standard", "OSM Estándar"),
    CARTO_VOYAGER("carto_voyager", "Carto Claro (Voyager)"),
    CARTO_POSITRON("carto_positron", "Carto Minimalista"),
    OPEN_TOPO("open_topo", "OpenTopoMap (Relieve)"),
    ESRI_WORLD_IMAGERY("esri_satellite", "Satélite (Esri)");

    fun toTileSource(): ITileSource = when (this) {
        OSM_STANDARD -> TileSourceFactory.MAPNIK

        CARTO_VOYAGER -> XYTileSource(
            "CartoVoyager",
            0, 19, 256, ".png",
            arrayOf(
                "https://a.basemaps.cartocdn.com/rastertiles/voyager/",
                "https://b.basemaps.cartocdn.com/rastertiles/voyager/",
                "https://c.basemaps.cartocdn.com/rastertiles/voyager/"
            ),
            "© OpenStreetMap © CARTO"
        )

        CARTO_POSITRON -> XYTileSource(
            "CartoPositron",
            0, 19, 256, ".png",
            arrayOf(
                "https://a.basemaps.cartocdn.com/light_all/",
                "https://b.basemaps.cartocdn.com/light_all/",
                "https://c.basemaps.cartocdn.com/light_all/"
            ),
            "© OpenStreetMap © CARTO"
        )

        OPEN_TOPO -> XYTileSource(
            "OpenTopoMap",
            0, 17, 256, ".png",
            arrayOf(
                "https://a.tile.opentopomap.org/",
                "https://b.tile.opentopomap.org/",
                "https://c.tile.opentopomap.org/"
            ),
            "© OpenStreetMap © OpenTopoMap"
        )

        ESRI_WORLD_IMAGERY -> object : OnlineTileSourceBase(
            "EsriWorldImagery",
            0, 19, 256, ".jpg",
            arrayOf("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/"),
            "© Esri"
        ) {
            override fun getTileURLString(pMapTileIndex: Long): String {
                val z = MapTileIndex.getZoom(pMapTileIndex)
                val x = MapTileIndex.getX(pMapTileIndex)
                val y = MapTileIndex.getY(pMapTileIndex)
                return "$baseUrl$z/$y/$x"
            }
        }
    }

    companion object {
        fun fromId(id: String?): MapLayerType {
            return entries.firstOrNull { it.id == id } ?: OSM_STANDARD
        }
    }
}
