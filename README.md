# 🚀 BigQuery Release Pulse

Una aplicación web moderna desarrollada con **Python Flask** y **HTML, CSS y JavaScript Vanilla**, diseñada para consultar en tiempo real las notas de versión (Release Notes) de **Google Cloud BigQuery** y permitir la publicación rápida de cualquier actualización en **X (Twitter)**.

---

## 📌 Características Principales

- 🔄 **Lector de Feed Atom/RSS en Tiempo Real**: Obtiene las notas de publicación directamente de la fuente oficial de Google Cloud (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
- ⚡ **Boton de Refresco con Spinner**: Permite actualizar el feed de notas en cualquier momento con un indicador visual de carga.
- 🐦 **Compositor Integrado para publicar en X (Twitter)**:
  - Genera automáticamente un borrador de Tweet para cualquier nota seleccionada.
  - **4 Plantillas predefinidas**: Estándar 🚀, Corto ⚡, Lista con viñetas 📌 y Anuncio oficial 📢.
  - **Contador dinámico de 280 caracteres** con anillo de progreso SVG y advertencia de límite.
  - **Botones de Hashtags rápidos**: `#BigQuery`, `#GoogleCloud`, `#GCP`, `#DataEngineering`, `#SQL`, etc.
  - **Apertura directa de la ventana de publicación de X (Twitter Intent)** y opción de copiar texto.
- 🎨 **Diseño Moderno & Modo Oscuro**: Interfaz elegante inspirada en la estética de Google Cloud con efectos de glassmorphism, badges de categorías por colores y micro-animaciones.
- 🔍 **Búsqueda y Filtros por Categoría**: Filtra rápidamente por tipo de actualización (*Feature*, *Change*, *Announcement*, *Security*, *Deprecated*) o busca palabras clave en tiempo real.

---

## 📁 Estructura del Proyecto

```text
bq-releases-notes/
├── app.py                  # Servidor Flask backend y parser XML de RSS
├── requirements.txt        # Dependencias de Python (Flask, BeautifulSoup4)
├── .gitignore              # Archivo de exclusión de Git
├── README.md               # Documentación del proyecto
├── templates/
│   └── index.html          # Plantilla HTML principal de la aplicación y modal de Tweet
└── static/
    ├── css/
    │   └── style.css       # Sistema de diseño, temas y estilos CSS
    └── js/
        └── app.js          # Lógica frontend Vanilla JS, peticiones AJAX y modal
```

---

## 🛠️ Requisitos Previos e Instalación

### 1. Requisitos
- **Python 3.8+** instalado.

### 2. Instalación de dependencias
Abre una terminal en la carpeta del proyecto e instala los paquetes requeridos:

```bash
pip install -r requirements.txt
```

---

## 🚀 Ejecución de la Aplicación

Para iniciar el servidor local de Flask, ejecuta:

```bash
python app.py
```

Abre tu navegador e ingresa a:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📡 Fuente de Datos

Las notas de versión son leídas en tiempo real desde el feed RSS/Atom oficial de Google Cloud:
- [BigQuery Release Notes Feed XML](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml)
