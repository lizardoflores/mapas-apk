package com.lizardo.ruta5pois.data.remote

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.database.FirebaseDatabase
import com.lizardo.ruta5pois.BuildConfig

object FirebaseProvider {
    @Volatile
    private var databaseInstance: FirebaseDatabase? = null

    fun initialize(context: Context): FirebaseDatabase {
        databaseInstance?.let { return it }

        synchronized(this) {
            databaseInstance?.let { return it }

            val existingApps = FirebaseApp.getApps(context)
            val app = if (existingApps.isNotEmpty()) {
                existingApps.first()
            } else {
                val options = FirebaseOptions.Builder()
                    .setProjectId(BuildConfig.FIREBASE_PROJECT_ID)
                    .setDatabaseUrl(BuildConfig.FIREBASE_DATABASE_URL)
                    .setApiKey(BuildConfig.FIREBASE_API_KEY)
                    .setApplicationId("1:000000000000:android:ruta5ns")
                    .build()
                FirebaseApp.initializeApp(context.applicationContext, options)
            }

            val db = FirebaseDatabase.getInstance(app, BuildConfig.FIREBASE_DATABASE_URL)
            runCatching { db.setPersistenceEnabled(true) }
            databaseInstance = db
            return db
        }
    }

    fun getDatabase(): FirebaseDatabase {
        return checkNotNull(databaseInstance) {
            "FirebaseProvider.initialize(context) debe invocarse en Ruta5App.onCreate()."
        }
    }
}
