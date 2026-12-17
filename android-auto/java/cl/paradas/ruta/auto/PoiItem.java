package cl.paradas.ruta.auto;

public final class PoiItem {
    public final String id;
    public final String lugar;
    public final String tipoParada;
    public final double km;
    public final double lat;
    public final double lng;
    public final String sentido;
    public final double distanceKm;

    public PoiItem(
            String id,
            String lugar,
            String tipoParada,
            double km,
            double lat,
            double lng,
            String sentido,
            double distanceKm) {
        this.id = id;
        this.lugar = lugar;
        this.tipoParada = tipoParada;
        this.km = km;
        this.lat = lat;
        this.lng = lng;
        this.sentido = sentido;
        this.distanceKm = distanceKm;
    }

    public String formattedKm() {
        if (Math.abs(km - Math.rint(km)) < 1e-6) {
            return String.valueOf((long) Math.rint(km));
        }
        return String.valueOf(km);
    }
}
