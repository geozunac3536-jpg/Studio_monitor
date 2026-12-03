# GeoSigma TCDS · OmniKernel Unified

App unificada para **Streamlit** que combina dos modos de operación:

- **Motor en vivo**: consulta USGS, NOAA SWPC y calcula métricas TCDS en tiempo real.
- **Backend Firebase**: consume un estado remoto resumido ya procesado.

## Estructura

- `app.py` → app principal lista para Streamlit.
- `requirements.txt` → dependencias para Streamlit Community Cloud.
- `.streamlit/config.toml` → configuración visual mínima.

## Ejecución local

```bash
pip install -r requirements.txt
streamlit run app.py
```

## Despliegue en Streamlit Community Cloud

1. Sube esta carpeta a un repositorio en GitHub.
2. En Streamlit Community Cloud, elige **Deploy an app**.
3. Selecciona tu repositorio y define como archivo principal `app.py`.
4. Si el build falla, revisa que `requirements.txt` esté en la raíz del repo y reinicia el despliegue.

La documentación oficial indica que Community Cloud detecta el archivo principal del repositorio y busca dependencias en `requirements.txt`; también permite configuración vía `.streamlit/config.toml`. citeturn393877search0turn393877search2turn393877search3

## Notas de diseño

- Se mantuvo el tema oscuro industrial del primer código.
- Se integró el selector multilenguaje y el módulo háptico del segundo.
- La app evita duplicar lógica con un ensamblador único de payload.
- El modo Firebase funciona como fallback o demo ligera.

## Recomendación práctica

Si quieres una demo pública más estable, usa **Firebase** como modo por defecto.
Si quieres mostrar potencia del motor TCDS, usa **motor en vivo** como predeterminado.
