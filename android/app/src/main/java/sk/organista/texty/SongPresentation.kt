package sk.organista.texty

import android.app.Presentation
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Display
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader

/**
 * Okno s textom na televízore. Sú dve podoby:
 * - [SongPresentation] – patrí k obrazovke aplikácie (MainActivity),
 * - [OverlayScreen] – prekrytie zo služby, ktoré zostane aj s aplikáciou
 *   na pozadí (PresentationService).
 */
interface TvScreen {
    val displayId: Int
    /** Otvorí okno; pri chybe vyhodí výnimku (volajúci ju zachytí). */
    fun open()
    fun render(stateJson: String)
    fun close()
    /** Zavolá sa, keď okno zavrie systém (napr. odpojenie televízora). */
    var onClosed: (() -> Unit)?
}

/**
 * WebView s premietacou stránkou (display.html?rezim=tv) – spoločné pre obe
 * podoby okna.
 */
class TvWebView(context: Context, private val assetLoader: WebViewAssetLoader) {

    private var ready = false
    private var pending: String? = null
    private val handler = Handler(Looper.getMainLooper())
    private var drawUntil = 0L

    val view: WebView = WebView(context).apply {
        setBackgroundColor(Color.BLACK)
        layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
        )
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.mediaPlaybackRequiresUserGesture = true
        // Bez tohto Android na veľkej obrazovke sám zväčšuje písmo
        // („text autosizing“) a text potom vytečie – na televízore bolo
        // vidieť menej riadkov než v náhľade na tablete.
        settings.textZoom = 100
        settings.layoutAlgorithm = WebSettings.LayoutAlgorithm.NORMAL
        isVerticalScrollBarEnabled = false
        isHorizontalScrollBarEnabled = false
        webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: android.webkit.WebResourceRequest) =
                assetLoader.shouldInterceptRequest(request.url)

            override fun onPageFinished(view: WebView, url: String) {
                ready = true
                pending?.let { render(it) }
                pending = null
            }

            // Keď WebView na televízore spadne, nesmie to zhodiť celú aplikáciu.
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                destroy()
                return true
            }
        }
    }

    private var destroyed = false

    /**
     * Okno na druhej obrazovke sa samo prekresľuje len vtedy, keď ho o to
     * niekto požiada. Po zmene textu preto chvíľu žiadame o prekreslenie
     * v každom snímku – inak by prelínanie zamrzlo v polovici.
     */
    private val keepDrawing = object : Runnable {
        override fun run() {
            if (destroyed) return
            view.invalidate()
            if (SystemClock.uptimeMillis() < drawUntil) handler.postDelayed(this, FRAME_MS)
        }
    }

    fun load() {
        // ?rezim=tv – stránka vie, že stav dostane z natívnej časti
        // a nemá sa pokúšať o spojenie so serverom ani o miestny prenos.
        view.loadUrl("${WebApp.BASE_URL}display.html?rezim=tv")
    }

    /** Pošle na televízor stav (slohu) ako JSON. */
    fun render(stateJson: String) {
        if (destroyed) return
        if (!ready) {
            pending = stateJson
            return
        }
        view.evaluateJavascript("window.organistaRender($stateJson);", null)
        // Prekresľuj, kým dobehne prelínanie (najdlhšie nastaviteľné je 400 ms).
        val running = drawUntil > SystemClock.uptimeMillis()
        drawUntil = SystemClock.uptimeMillis() + DRAW_WINDOW_MS
        if (!running) handler.post(keepDrawing)
    }

    fun destroy() {
        if (destroyed) return
        destroyed = true
        drawUntil = 0L
        handler.removeCallbacks(keepDrawing)
        runCatching { view.destroy() }
    }

    private companion object {
        const val FRAME_MS = 16L
        const val DRAW_WINDOW_MS = 800L
    }
}

/** Druhá obrazovka, ktorá patrí k obrazovke aplikácie (MainActivity). */
class SongPresentation(
    outerContext: Context,
    display: Display,
    private val assetLoader: WebViewAssetLoader,
) : Presentation(outerContext, display), TvScreen {

    private var tv: TvWebView? = null
    private var pending: String? = null

    override val displayId: Int = display.displayId
    override var onClosed: (() -> Unit)? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val next = TvWebView(context, assetLoader)
        tv = next
        setContentView(next.view)
        window?.decorView?.setBackgroundColor(Color.BLACK)
        next.load()
        pending?.let { next.render(it) }
        pending = null
        setOnDismissListener { onClosed?.invoke() }
    }

    override fun open() = show()

    override fun render(stateJson: String) {
        val view = tv
        if (view == null) pending = stateJson else view.render(stateJson)
    }

    override fun close() {
        setOnDismissListener(null)
        runCatching { dismiss() }
        tv?.destroy()
        tv = null
    }
}

/**
 * Druhá obrazovka ako prekrytie („Zobrazovať cez iné aplikácie“) – drží ju
 * služba, takže zostane na televízore aj s aplikáciou na pozadí.
 *
 * Nepoužíva sa tu Presentation: tá si v Androide 11+ vytvorí okno typu
 * „prezentácia“ a zmena typu na prekrytie potom pri otvorení zhodí celú
 * aplikáciu („Window type mismatch“). Preto sa WebView pridá priamo cez
 * WindowManager s kontextom pre okno typu prekrytie na danej obrazovke.
 */
class OverlayScreen(
    service: Context,
    display: Display,
    assetLoader: WebViewAssetLoader,
) : TvScreen {

    private val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
        @Suppress("DEPRECATION")
        WindowManager.LayoutParams.TYPE_PHONE
    }
    private val windowContext: Context = service.createDisplayContext(display).let { displayContext ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            displayContext.createWindowContext(type, null)
        } else {
            displayContext
        }
    }
    private val windowManager = windowContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val tv = TvWebView(windowContext, assetLoader)
    private var added = false

    override val displayId: Int = display.displayId
    override var onClosed: (() -> Unit)? = null

    override fun open() {
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                or WindowManager.LayoutParams.FLAG_FULLSCREEN
                or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
            PixelFormat.OPAQUE,
        )
        windowManager.addView(tv.view, params)
        added = true
        tv.load()
    }

    override fun render(stateJson: String) = tv.render(stateJson)

    override fun close() {
        if (added) runCatching { windowManager.removeViewImmediate(tv.view) }
        added = false
        tv.destroy()
    }
}
