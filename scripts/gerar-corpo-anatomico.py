"""Prepara detalhes anatômicos do OBJ hm08 (CC0) para o mapa corporal.

Uso: blender -b --factory-startup -t 1 -P scripts/gerar-corpo-anatomico.py -- base.obj public/modelos/corpo-anatomico-v1.json
"""
import json
import math
import sys

import bpy
from mathutils import Vector

entrada, destino = sys.argv[sys.argv.index("--") + 1:]
vertices = []
grupos = {}
grupo = ""
with open(entrada, encoding="utf-8") as arquivo:
    for linha in arquivo:
        dados = linha.split()
        if not dados:
            continue
        if dados[0] == "v":
            vertices.append(tuple(map(float, dados[1:4])))
        elif dados[0] == "g":
            grupo = dados[1]
        elif dados[0] == "f":
            grupos.setdefault(grupo, []).append(tuple(int(p.split("/")[0]) - 1 for p in dados[1:]))

def recortar(faces, filtro):
    return [face for face in faces if all(filtro(*vertices[i]) for i in face)]

def montar(faces, nome, transformar, cor, orcamento):
    usados = sorted({i for face in faces for i in face})
    indice = {x: i for i, x in enumerate(usados)}
    malha = bpy.data.meshes.new(nome)
    malha.from_pydata([transformar(*vertices[i]) for i in usados], [], [
        tuple(indice[i] for i in face) for face in faces
    ])
    malha.update()
    objeto = bpy.data.objects.new(nome, malha)
    bpy.context.collection.objects.link(objeto)
    bpy.context.view_layer.objects.active = objeto
    objeto.select_set(True)
    if orcamento < len(faces) * 2:
        reduzir = objeto.modifiers.new("Otimização para celular", "DECIMATE")
        reduzir.ratio = orcamento / (len(faces) * 2)
        bpy.ops.object.modifier_apply(modifier=reduzir.name)
    objeto.data.calc_loop_triangles()
    posicoes, normais, triangulos = [], [], []
    for ponto in objeto.data.vertices:
        posicoes.extend(round(x * 10000) for x in ponto.co)
        normais.extend(round(x * 127) for x in ponto.normal)
    for pol in objeto.data.loop_triangles:
        centro = sum((objeto.data.vertices[i].co for i in pol.vertices), Vector((0, 0, 0))) / 3
        triangulos.extend([*pol.vertices, cor(*centro)])
    objeto.select_set(False)
    return [posicoes, normais, triangulos]

def rosto(x, y, z):
    return (x * .167, 1.14 + (y - 5.82) * .212, (z - .56) * .174)

def cor_rosto(x, y, z):
    if z > .112 and abs(x) < .044 and 1.401 < y < 1.422:
        return 3
    if z > .102 and .055 < abs(x) < .114 and 1.411 < y < 1.463:
        return 2
    return 1 if z > .158 and abs(x) < .045 and 1.427 < y < 1.471 else 0

def cabelo(x, y, z):
    origem = Vector((0, 1.51, -.025))
    ponto = Vector(rosto(x, y, z))
    direcao = (ponto - origem).normalized()
    ondulacao = .003 * math.sin(x * 3.9 + y * 5) * math.sin(z * 7)
    return ponto + direcao * (.018 + ondulacao)

def cor_cabelo(x, y, z):
    fibra = math.sin(x * 259 + z * 83 + math.sin(y * 87)) + math.sin(z * 149 - x * 31)
    return 5 if fibra < -.55 else 7 if fibra > 1.25 else 6

def montar_olho(lado):
    def cor(x, y, z):
        tx, ty, _ = rosto(lado * .307, 7.284, 1.36)
        raio = math.hypot(x - tx, y - ty)
        return 10 if z > .130 and raio < .007 else 9 if z > .127 and raio < .017 else 8
    return montar(grupos[f"helper-{'l' if lado > 0 else 'r'}-eye"], f"Olho {lado}", rosto, cor, 140)

pulso = Vector((4.312, 2.452, 1.757))
distal = (Vector((4.397, 2.074, 1.875)) - pulso).normalized()
eixo_x = (Vector((1, 0, 0)) - distal * distal.x).normalized()
eixo_z = eixo_x.cross(distal).normalized()

def mao(x, y, z):
    p = Vector((x, y, z)) - pulso
    return (.199 * p.dot(eixo_x), .199 * p.dot(distal), .199 * p.dot(eixo_z))

def cor_mao(x, y, z):
    return 1 if y > .142 and abs(x) > .024 else 0

pele = recortar(grupos["body"], lambda x, y, z: y > 5.82 and abs(x) < 1.5)
fios = recortar(grupos["body"], lambda x, y, z: y > 7.03 + max(0, z + .46) * .50 + .07 * math.sin(x * 1.9))
punho = recortar(grupos["body"], lambda x, y, z: x > 3.92 and (Vector((x, y, z)) - pulso).dot(distal) > -.072)
figura = {
    "cabeca": [
        montar(pele, "Cabeça e pescoço", rosto, cor_rosto, 2600),
        montar(fios, "Cabelo", cabelo, cor_cabelo, 1000),
        montar_olho(1), montar_olho(-1),
    ],
    "mao": [montar(punho, "Mão", mao, cor_mao, 740)],
}
with open(destino, "w", encoding="utf-8") as arquivo:
    json.dump(figura, arquivo, separators=(",", ":"))
print({k: sum(len(a[2]) // 4 for a in m) for k, m in figura.items()})
