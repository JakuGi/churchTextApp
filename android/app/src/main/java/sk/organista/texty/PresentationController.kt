package sk.organista.texty

import android.content.Context
import android.hardware.display.DisplayManager
import android.media.MediaRouter
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Display
import android.view.WindowManager
import androidx.webkit.WebViewAssetLoader

/**
 * Sleduje, či je k tabletu pripojená druhá obrazovka, a keď áno, spustí na nej
 * premietanie. Funguje rovnako pre HDMI, bezdrôtový displej aj pre zrkadlenie
 * obrazovky cez Chromecast – Android všetky tieto prípady ohlási ako
 * „prezentačný displej“.
 *
 * `overlay = true` – okno sa otvára ako prekrytie zo služby
 * (PresentationService), takže zostane na televízore aj vtedy, keď je
 * aplikácia na pozadí. Inak patrí k obrazovke aplikácie (MainActivity).
 */
class PresentationController(
    private val context: Context,
    private val assetLoader: WebViewAssetLoader,
    private val overlay: Boolean = false,
    private val onChange: (name: String?) -> Unit,
) {

    private val handler = Handler(Looper.getMainLooper())
    private val mediaRouter = context.getSystemService(Context.MEDIA_ROUTER_SERVICE) as MediaRouter
    private val displayManager = context.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager

    private var presentation: SongPresentation? = null
    private var lastState: String = "null"
    private var started = false

    var displayName: String? = null
        private set

    private val routerCallback = object : MediaRouter.SimpleCallback() {
        override fun onRouteSelected(router: MediaRouter, type: Int, info: MediaRouter.RouteInfo) = refresh()
        override fun onRouteUnselected(router: MediaRouter, type: Int, info: MediaRouter.RouteInfo) = refresh()
        override fun onRoutePresentationDisplayChanged(router: MediaRouter, info: MediaRouter.RouteInfo) = refresh()
    }

    private val displayListener = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(displayId: Int) = refresh()
        override fun onDisplayRemoved(displayId: Int) = refresh()
        override fun onDisplayChanged(displayId: Int) = refresh()
    }

    fun start() {
        if (started) return
        started = true
        mediaRouter.addCallback(MediaRouter.ROUTE_TYPE_LIVE_VIDEO, routerCallback)
        displayManager.registerDisplayListener(displayListener, handler)
        refresh()
    }

    fun stop() {
        if (!started) return
        started = false
        mediaRouter.removeCallback(routerCallback)
        displayManager.unregisterDisplayListener(displayListener)
        dismiss()
    }

    /** Uloží posledný stav a hneď ho pošle na televízor, ak je pripojený. */
    fun publish(stateJson: String) {
        lastState = stateJson
        presentation?.render(stateJson)
    }

    private fun pickDisplay(): Display? {
        val route = mediaRouter.getSelectedRoute(MediaRouter.ROUTE_TYPE_LIVE_VIDEO)
        route?.presentationDisplay?.let { return it }
        return displayManager.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION).firstOrNull()
    }

    private fun refresh() {
        handler.post {
            if (!started) return@post
            val display = pickDisplay()
            val current = presentation

            if (display == null) {
                if (current != null) dismiss()
                notifyChange(null)
                return@post
            }
            if (current != null && current.display?.displayId == display.displayId) {
                notifyChange(display.name)
                return@post
            }

            dismiss()
            val next = SongPresentation(context, display, assetLoader)
            if (overlay) {
                // Okno zo služby nemá obrazovku aplikácie, ku ktorej by patrilo –
                // otvorí sa ako prekrytie (povolenie „Zobrazovať cez iné aplikácie“).
                @Suppress("DEPRECATION")
                next.window?.setType(
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    } else {
                        WindowManager.LayoutParams.TYPE_PHONE
                    },
                )
            }
            try {
                next.show()
            } catch (error: WindowManager.InvalidDisplayException) {
                next.destroy()
                notifyChange(null)
                return@post
            } catch (error: WindowManager.BadTokenException) {
                // Povolenie medzitým odobraté – okno sa otvoriť nedá.
                next.destroy()
                notifyChange(null)
                return@post
            }
            next.setOnDismissListener {
                if (presentation === next) {
                    presentation = null
                    notifyChange(null)
                }
            }
            next.render(lastState)
            presentation = next
            notifyChange(display.name)
        }
    }

    private fun notifyChange(name: String?) {
        if (displayName == name) return
        displayName = name
        onChange(name)
    }

    private fun dismiss() {
        presentation?.let {
            it.setOnDismissListener(null)
            runCatching { it.dismiss() }
            it.destroy()
        }
        presentation = null
    }
}
