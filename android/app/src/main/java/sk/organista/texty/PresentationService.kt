package sk.organista.texty

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader

/**
 * Premietanie, ktoré prežije odchod aplikácie do pozadia.
 *
 * Okno na televízore (Presentation) patrí normálne k obrazovke aplikácie
 * a Android ho schová, keď aplikácia odíde do pozadia. Táto služba ho drží
 * sama – ako prekrytie (povolenie „Zobrazovať cez iné aplikácie“) – a kým
 * beží, Android ukazuje trvalú notifikáciu. Bez povolenia sa nepoužije
 * a premietanie funguje ako predtým (len kým je aplikácia na obrazovke).
 */
class PresentationService : Service() {

    private var controller: PresentationController? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        startInForeground()
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        val next = PresentationController(this, loader, overlay = true, onFailure = ::fail) { name ->
            displayName = name
            onDisplayChange?.invoke(name)
        }
        controller = next
        instance = this
        next.publish(lastState)
        next.start()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            // „Ukončiť“ v notifikácii – premietanie mimo aplikácie skončí.
            stopSelf()
        }
        return START_NOT_STICKY
    }

    /** Aplikácia zavretá zo zoznamu posledných aplikácií – premietanie končí. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        stopSelf()
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        controller?.stop()
        controller = null
        if (instance === this) instance = null
        if (displayName != null) {
            displayName = null
            onDisplayChange?.invoke(null)
        }
        super.onDestroy()
    }

    fun publish(stateJson: String) {
        controller?.publish(stateJson)
    }

    /**
     * Prekrytie sa na tomto zariadení otvoriť nedá – služba skončí a okno
     * na TV otvorí znova obrazovka aplikácie (ako bez povolenia).
     */
    private fun fail() {
        failed = true
        onFailure?.invoke()
        stopSelf()
    }

    private fun startInForeground() {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager?.createNotificationChannel(
                NotificationChannel(CHANNEL, "Premietanie", NotificationManager.IMPORTANCE_LOW).apply {
                    description = "Kým beží, texty piesní sa premietajú aj s aplikáciou na pozadí."
                    setShowBadge(false)
                },
            )
        }
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        val open = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            flags,
        )
        val stop = PendingIntent.getService(
            this, 1,
            Intent(this, PresentationService::class.java).setAction(ACTION_STOP),
            flags,
        )
        val notification = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle("Organista premieta")
            .setContentText("Texty piesní idú na televízor aj s aplikáciou na pozadí.")
            .setContentIntent(open)
            .addAction(0, "Ukončiť", stop)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        } else {
            0
        }
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type)
    }

    companion object {
        private const val CHANNEL = "premietanie"
        private const val NOTIFICATION_ID = 1
        private const val ACTION_STOP = "sk.organista.texty.ZASTAVIT_PREMIETANIE"

        /** Bežiaca služba (alebo null) – MainActivity jej posiela stav. */
        var instance: PresentationService? = null
            private set

        /** Názov televízora, na ktorý služba premieta. */
        var displayName: String? = null
            private set

        /** Posledný stav, aby ho služba vedela ukázať hneď po štarte. */
        var lastState: String = "null"

        /** Prekrytie sa nepodarilo otvoriť – do reštartu aplikácie sa už neskúša. */
        var failed = false
            private set

        /** MainActivity: služba to vzdala, premietať má znova aktivita. */
        var onFailure: (() -> Unit)? = null

        /** MainActivity sa sem prihlási, aby sa dozvedela o pripojení/odpojení TV. */
        var onDisplayChange: ((String?) -> Unit)? = null

        /** Má aplikácia povolenie kresliť cez iné aplikácie? */
        fun allowed(context: Context): Boolean = Settings.canDrawOverlays(context)

        /** Má sa premietať zo služby? (povolenie je a prekrytie predtým nezlyhalo) */
        fun usable(context: Context): Boolean = allowed(context) && !failed

        fun start(context: Context) {
            ContextCompat.startForegroundService(context, Intent(context, PresentationService::class.java))
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, PresentationService::class.java))
        }
    }
}
