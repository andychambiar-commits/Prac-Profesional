```mermaid
flowchart LR
    AD(("Admin-Diseñador"))
    HOST(("Host Impresora 3D"))

    subgraph M5["Módulo 5: Taller, Impresoras e Inventario"]
        UC1(["Gestionar inventario de filamento y resina"])
        UC2(["Registrar y monitorear granja de impresoras"])
        UC3(["Asignar orden de impresión a máquina"])
        UC4(["Reportar progreso y capa en tiempo real"])
        UC5(["Registrar post-procesado y control de calidad"])
        UC6(["Descontar consumo de material"])
    end

    AD --- UC1
    AD --- UC2
    AD --- UC3
    AD --- UC5
    HOST --- UC4
    UC3 -.->|"«include»"| UC6
```