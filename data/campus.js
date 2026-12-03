// 三峡大学宜昌校本部数字孪生首版场景数据
// 坐标来自 2021 版校园修建性详细规划总平面图的可见轮廓，按同一张图的北向上方向整理。
// OSM 参照：way 627453494，约 30.7160–30.7319N、111.3031–111.3206E。
(function () {
  const buildingsLegacy = [
    // 北部教学科研组团
    { id: 'eng', kind: 'academic', x: 685, y: 238, w: 82, d: 34, h: 26, angle: -8, shape: 'academic' },
    { id: 'eng-lab', kind: 'academic', x: 778, y: 226, w: 74, d: 30, h: 23, angle: -8 },
    { id: 'science-a', kind: 'academic', x: 864, y: 226, w: 68, d: 30, h: 24, angle: 5 },
    { id: 'science-b', kind: 'academic', x: 942, y: 236, w: 70, d: 30, h: 24, angle: 5 },
    { id: 'life-science', kind: 'academic', x: 1030, y: 246, w: 72, d: 34, h: 26, angle: 8 },
    { id: 'animal-lab', kind: 'academic', x: 1098, y: 258, w: 46, d: 28, h: 20, angle: 8 },
    { id: 'bio-materials', kind: 'academic', x: 1186, y: 259, w: 102, d: 38, h: 32, angle: -7, shape: 'bio' },
    { id: 'mechanical-a', kind: 'academic', x: 683, y: 316, w: 92, d: 34, h: 28, angle: -5 },
    { id: 'mechanical-b', kind: 'academic', x: 791, y: 323, w: 76, d: 30, h: 26, angle: -5 },
    { id: 'materials-a', kind: 'academic', x: 884, y: 323, w: 84, d: 30, h: 26, angle: 3 },
    { id: 'materials-b', kind: 'academic', x: 982, y: 328, w: 78, d: 30, h: 25, angle: 3 },
    { id: 'engineering-training', kind: 'facility', x: 1080, y: 329, w: 70, d: 34, h: 23, angle: 6 },
    { id: '逸夫楼', kind: 'academic', x: 691, y: 393, w: 80, d: 38, h: 30, angle: -3 },
    { id: 'research-a', kind: 'academic', x: 814, y: 398, w: 88, d: 34, h: 28, angle: 0 },
    { id: 'research-b', kind: 'academic', x: 925, y: 398, w: 92, d: 32, h: 28, angle: 2 },
    { id: 'admin', kind: 'facility', x: 1037, y: 404, w: 60, d: 45, h: 34, angle: 4, shape: 'admin' },
    { id: 'graduate-school', kind: 'facility', x: 1110, y: 405, w: 58, d: 30, h: 26, angle: 5 },
    { id: 'water-museum', kind: 'facility', x: 1210, y: 405, w: 64, d: 30, h: 22, angle: -8 },
    // 西苑及中区
    { id: 'xiyuan-canteen', kind: 'facility', x: 625, y: 492, w: 70, d: 34, h: 20, angle: -3 },
    { id: 'computer', kind: 'academic', x: 745, y: 493, w: 94, d: 38, h: 32, angle: 0 },
    { id: 'computer-annex', kind: 'academic', x: 745, y: 548, w: 84, d: 27, h: 25, angle: 0 },
    { id: 'library', kind: 'facility', x: 909, y: 493, w: 102, d: 62, h: 46, shape: 'library' },
    { id: 'gymnasium', kind: 'facility', x: 1034, y: 491, w: 78, d: 60, h: 34, shape: 'gym' },
    { id: 'training-hall', kind: 'facility', x: 1132, y: 495, w: 82, d: 44, h: 30, shape: 'gym' },
    { id: 'old-activity', kind: 'facility', x: 1250, y: 496, w: 55, d: 28, h: 20 },
    { id: 'school-hospital', kind: 'facility', x: 632, y: 589, w: 66, d: 30, h: 25 },
    { id: 'service-centre', kind: 'facility', x: 738, y: 602, w: 78, d: 32, h: 23 },
    { id: 'reception', kind: 'facility', x: 862, y: 591, w: 60, d: 26, h: 22 },
    { id: 'old-age-centre', kind: 'facility', x: 969, y: 594, w: 66, d: 26, h: 21 },
    { id: 'international-centre', kind: 'facility', x: 1087, y: 588, w: 72, d: 28, h: 23 },
    { id: 'west-gate-lodge', kind: 'facility', x: 563, y: 700, w: 32, d: 24, h: 16, shape: 'gate' },
    // 中南部学院和生活服务
    { id: 'teaching-1', kind: 'academic', x: 872, y: 679, w: 68, d: 30, h: 25, angle: -4 },
    { id: 'teaching-2', kind: 'academic', x: 962, y: 678, w: 72, d: 30, h: 26, angle: 4 },
    { id: 'teaching-3', kind: 'academic', x: 1055, y: 676, w: 68, d: 28, h: 24, angle: 3 },
    { id: 'teaching-4', kind: 'academic', x: 1145, y: 685, w: 80, d: 34, h: 27, angle: -5 },
    { id: 'teaching-5', kind: 'academic', x: 1243, y: 680, w: 70, d: 32, h: 24, angle: -5 },
    { id: 'teaching-6', kind: 'academic', x: 855, y: 742, w: 66, d: 29, h: 23, angle: -6 },
    { id: 'teaching-7', kind: 'academic', x: 950, y: 742, w: 70, d: 29, h: 23, angle: 3 },
    { id: 'teaching-8', kind: 'academic', x: 1044, y: 738, w: 66, d: 30, h: 23, angle: 4 },
    { id: 'teaching-9', kind: 'academic', x: 1139, y: 749, w: 72, d: 30, h: 24, angle: -5 },
    { id: 'teaching-10', kind: 'academic', x: 1238, y: 752, w: 76, d: 31, h: 24, angle: -6 },
    { id: 'service-a', kind: 'facility', x: 778, y: 806, w: 80, d: 32, h: 24, angle: -5 },
    { id: 'service-b', kind: 'facility', x: 892, y: 810, w: 70, d: 30, h: 23, angle: 2 },
    { id: 'service-c', kind: 'facility', x: 997, y: 808, w: 82, d: 30, h: 23, angle: 4 },
    { id: 'service-d', kind: 'facility', x: 1116, y: 812, w: 76, d: 30, h: 23, angle: -2 },
    { id: 'service-e', kind: 'facility', x: 1220, y: 817, w: 84, d: 31, h: 24, angle: -4 },
    { id: 'south-canteen', kind: 'facility', x: 695, y: 1012, w: 84, d: 34, h: 21, angle: 3 },
    { id: 'qin-canteen', kind: 'facility', x: 954, y: 984, w: 70, d: 30, h: 20, angle: 0 },
    { id: 'south-gate-lodge', kind: 'facility', x: 731, y: 1118, w: 34, d: 25, h: 16, shape: 'gate' },
    // 东苑学院与公寓区
    { id: 'east-service', kind: 'facility', x: 1302, y: 324, w: 64, d: 30, h: 22, angle: 8 },
    { id: 'east-academic-1', kind: 'academic', x: 1276, y: 474, w: 66, d: 30, h: 24, angle: 8 },
    { id: 'east-academic-2', kind: 'academic', x: 1343, y: 489, w: 56, d: 28, h: 22, angle: 8 },
    { id: 'east-canteen', kind: 'facility', x: 1343, y: 596, w: 68, d: 30, h: 20, angle: 8 },
    { id: 'east-sport', kind: 'facility', x: 1334, y: 689, w: 52, d: 26, h: 19, shape: 'gym' },
    { id: 'east-gate-lodge', kind: 'facility', x: 1402, y: 781, w: 31, d: 24, h: 15, shape: 'gate' },
    // 西苑宿舍群
    { id: 'xiyuan-1', kind: 'housing', x: 620, y: 309, w: 48, d: 24, h: 28, angle: -4 },
    { id: 'xiyuan-2', kind: 'housing', x: 620, y: 354, w: 50, d: 24, h: 30, angle: -4 },
    { id: 'xiyuan-3', kind: 'housing', x: 620, y: 403, w: 48, d: 24, h: 30, angle: -4 },
    { id: 'xiyuan-4', kind: 'housing', x: 620, y: 450, w: 50, d: 24, h: 30, angle: -4 },
    { id: 'xiyuan-5', kind: 'housing', x: 713, y: 275, w: 50, d: 24, h: 28, angle: 0 },
    { id: 'xiyuan-6', kind: 'housing', x: 713, y: 321, w: 50, d: 24, h: 30 },
    { id: 'xiyuan-7', kind: 'housing', x: 713, y: 369, w: 50, d: 24, h: 30 },
    { id: 'xiyuan-8', kind: 'housing', x: 713, y: 416, w: 50, d: 24, h: 30 },
    // 东苑宿舍群，沿图中台地和山坡布置
    { id: 'dongyuan-1', kind: 'housing', x: 1174, y: 306, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-2', kind: 'housing', x: 1240, y: 316, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-3', kind: 'housing', x: 1302, y: 338, w: 56, d: 24, h: 29, angle: 7 },
    { id: 'dongyuan-4', kind: 'housing', x: 1203, y: 359, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-5', kind: 'housing', x: 1270, y: 373, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-6', kind: 'housing', x: 1334, y: 397, w: 56, d: 24, h: 29, angle: 7 },
    { id: 'dongyuan-7', kind: 'housing', x: 1195, y: 425, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-8', kind: 'housing', x: 1260, y: 438, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-9', kind: 'housing', x: 1330, y: 452, w: 56, d: 24, h: 29, angle: 7 },
    { id: 'dongyuan-10', kind: 'housing', x: 1213, y: 521, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-11', kind: 'housing', x: 1280, y: 535, w: 56, d: 24, h: 29, angle: -7 },
    { id: 'dongyuan-12', kind: 'housing', x: 1350, y: 548, w: 56, d: 24, h: 29, angle: 7 },
    // 南苑、沁苑研究生与学生公寓群
    { id: 'nanyuan-1', kind: 'housing', x: 650, y: 838, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-2', kind: 'housing', x: 710, y: 852, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-3', kind: 'housing', x: 770, y: 860, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-4', kind: 'housing', x: 650, y: 900, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-5', kind: 'housing', x: 710, y: 914, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-6', kind: 'housing', x: 770, y: 920, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-7', kind: 'housing', x: 646, y: 967, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-8', kind: 'housing', x: 706, y: 979, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'nanyuan-9', kind: 'housing', x: 766, y: 989, w: 50, d: 25, h: 29, angle: 5 },
    { id: 'qin-1', kind: 'housing', x: 825, y: 883, w: 52, d: 25, h: 28, angle: -2 },
    { id: 'qin-2', kind: 'housing', x: 885, y: 886, w: 52, d: 25, h: 28, angle: -2 },
    { id: 'qin-3', kind: 'housing', x: 945, y: 889, w: 52, d: 25, h: 28, angle: -2 },
    { id: 'qin-4', kind: 'housing', x: 825, y: 935, w: 52, d: 25, h: 28, angle: -2 },
    { id: 'qin-5', kind: 'housing', x: 885, y: 938, w: 52, d: 25, h: 28, angle: -2 },
    { id: 'qin-6', kind: 'housing', x: 945, y: 941, w: 52, d: 25, h: 28, angle: -2 },
    { id: 'qin-7', kind: 'housing', x: 1036, y: 900, w: 52, d: 25, h: 28, angle: 5 },
    { id: 'qin-8', kind: 'housing', x: 1096, y: 905, w: 52, d: 25, h: 28, angle: 5 },
    { id: 'grad-1', kind: 'housing', x: 1108, y: 958, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-2', kind: 'housing', x: 1172, y: 964, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-3', kind: 'housing', x: 1236, y: 969, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-4', kind: 'housing', x: 1300, y: 965, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-5', kind: 'housing', x: 1108, y: 1010, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-6', kind: 'housing', x: 1172, y: 1015, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-7', kind: 'housing', x: 1236, y: 1020, w: 56, d: 25, h: 30, angle: 5 },
    { id: 'grad-8', kind: 'housing', x: 1300, y: 1015, w: 56, d: 25, h: 30, angle: 5 },
    // 南端教师公寓、留学生公寓
    { id: 'teacher-1', kind: 'housing', x: 840, y: 1056, w: 52, d: 25, h: 29, angle: 4 },
    { id: 'teacher-2', kind: 'housing', x: 900, y: 1058, w: 52, d: 25, h: 29, angle: 4 },
    { id: 'teacher-3', kind: 'housing', x: 960, y: 1058, w: 52, d: 25, h: 29, angle: 4 },
    { id: 'teacher-4', kind: 'housing', x: 1020, y: 1056, w: 52, d: 25, h: 29, angle: 4 },
    { id: 'foreign-1', kind: 'housing', x: 1088, y: 1070, w: 52, d: 25, h: 29, angle: 7 },
    { id: 'foreign-2', kind: 'housing', x: 1148, y: 1078, w: 52, d: 25, h: 29, angle: 7 },
    { id: 'foreign-3', kind: 'housing', x: 1208, y: 1084, w: 52, d: 25, h: 29, angle: 7 },
  ];

  // 局部台阶形轮廓直接取自总平面图，其他建筑以同位置的简化体块表示。
  const southGate=[659.25,1104];
  const xilingCorner=[661.63,1198.04];
  const xilingCrossing=[664.10,1210.55];
  const xilingSouth=[672.15,1221.42];
  const hydroCourt=[657.62,355.22];
  const humanitiesCenter=[999.10,558.30];
  const humanitiesTrail=[[897.0,593.35],[899.6,592.25],[906.3,588.8],[913,586.7],
    [925,584.4],[934.8,584.65],[941.4,590.1],[950.1,594.6],[963.8,595.3],
    [974.9,591.0],[982.7,580.2],[989.15,568.9]];
  const buildings = [
    { id: 'hydro', kind: 'academic', x: hydroCourt[0], y: 373.3, w: 40.8, d: 11.1, h: 23.1, shape: 'hydro',
      polygon: [[-33,371],[-20,371],[-20,367],[20,367],[20,370],[36,370],[36,380],[20,380],[20,378],[-20,378],[-20,382],[-33,382]]
        .map(([offset,y])=>[hydroCourt[0]+offset,y]) },
    { id: 'water-science', kind: 'academic', x: 677.5, y: 294.5, w: 41.6, d: 25.5, h: 27.4,
      polygon: [[651,302],[651,290],[665,286],[666,280],[697,275],[701,291],[700,311],[683,311],[682,305],[665,307]] },
    { id: 'electric-science', kind: 'academic', x: 739, y: 341, w: 40, d: 9.8, h: 11.3, angle: -2.8 },
    { id: 'information-science', kind: 'academic', x: 741, y: 364, w: 41, d: 10.6, h: 11.5, angle: -11 },
    { id: 'science-annex-north', kind: 'academic', x: 766.8, y: 354, w: 8.6, d: 9, h: 4.4, angle: -12, annex: true },
    { id: 'science-annex-south', kind: 'academic', x: 770, y: 367, w: 8.2, d: 5.8, h: 3.6, angle: -12, annex: true },
    { id: 'training-hall', kind: 'facility', x: 845, y: 455, w: 52, d: 33, h: 11, shape: 'gym',
      polygon: [[817,442],[835,441],[835,436],[872,436],[874,467],[817,471]] },
    { id: 'gymnasium', kind: 'facility', x: 837, y: 498, w: 34, d: 35, h: 12, shape: 'gym',
      polygon: [[824,482],[844,483],[854,490],[853,507],[845,516],[826,513],[820,503],[821,491]] },
    { id: 'library', kind: 'facility', x: 867, y: 557, w: 56, d: 55, h: 16, shape: 'library',
      polygon: [[839,532],[862,533],[888,532],[895,539],[895,577],[890,584],[865,582],[839,584],[839,568],[846,565],[852,561],[852,552],[846,547],[838,545]] },
    // Plan items 12 and 11, immediately south of the library. The two teaching wings
    // share a west-facing entrance and an elevated link across the courtyard.
    { id: 'it-north', kind: 'academic', x: 827, y: 610, w: 47, d: 13, h: 12 },
    { id: 'it-south', kind: 'academic', x: 826.5, y: 636, w: 46, d: 13, h: 12 },
    { id: 'administration', kind: 'facility', x: 822, y: 663, w: 37, d: 13, h: 11 },
    { id: 'bio-materials', kind: 'academic', x: 970, y: 782, w: 43, d: 79, h: 12.82, shape: 'bio',
      polygon: [[957,747],[984,746],[984,765],[991,765],[991,782],[984,782],[984,798],[994,799],[994,827],[952,827],[951,808],[960,806],[958,792],[949,791],[950,768],[957,767]] },
    { id: 'reception', kind: 'facility', x: 865, y: 354, w: 34, d: 26, h: 11,
      polygon: [[850,343],[866,342],[866,350],[879,350],[879,366],[850,366],[850,360],[844,360],[844,347]] },
    { id: 'humanities-west', kind: 'academic', x: 959, y: 549, w: 32, d: 47, h: 14,
      polygon: [[944,530],[958,528],[958,536],[974,538],[973,548],[961,547],[960,561],[976,560],[977,572],[946,573]] },
    { id: 'humanities-east', kind: 'academic', x: 1040, y: 551, w: 28, d: 43, h: 12,
      polygon: [[1027,534],[1039,534],[1039,529],[1054,532],[1052,566],[1029,568],[1028,560],[1041,558],[1041,546],[1027,545]] },
    { id: 'science', kind: 'academic', x: 714, y: 720, w: 49, d: 36, h: 14,
      polygon: [[690,708],[712,707],[712,713],[738,712],[738,735],[692,736],[692,727],[724,728],[723,719],[689,719]] },
    { id: 'yifu', kind: 'academic', x: 714, y: 795, w: 59, d: 76, h: 11.6,
      front: [[736,764],[740,770],[738,773],[729.9,779.7],[723.5,788],[721.2,799],[721.9,809],[724.8,818],[729.6,826.3]],
      polygon: [[704,757],[736,757],[737,764],[741,770],[739,774],[730,780],[724,789],[722,799],[724,811],[730,826],[724,832],[712,833],[707,829],[708,822],[715,817],[681,817],[681,804],[716,804],[719,790],[689,790],[689,780],[719,780],[731,772],[734,767],[704,767]] },
    { id: 'engineering', kind: 'academic', x: 668, y: 906, w: 54, d: 51, h: 13.5,
      polygon: [[652,877],[680,886],[678.6,892],[674.2,891],[673.3,894],[700.8,902.7],[698.6,910.7],[690.5,908.2],[687,924],[679.5,922],[683.4,906],[671.2,902.4],[670.1,906],[675.7,907.8],[673.4,915.6],[644,907.4]] },
    { id: 'creek-lab', kind: 'academic', x: 854.5, y: 771, w: 20.5, d: 10.6, h: 4.6, angle: -3 },
    { id: 'qinyuan-canteen', kind: 'facility', x: 876.6, y: 893, w: 52, d: 35, h: 7.3,
      polygon: [[853.1,876],[900.1,876],[900.1,890],[903.05,890],[903.05,911],[892.7,911],
        [892.7,903.9],[861.9,903.9],[861.9,910.7],[851.1,910.7],[851.1,890.3],[853.1,890.3]] },
    { id: 'science-canteen', kind: 'facility', x: 1279, y: 567, w: 40, d: 40, h: 10,
      polygon: [[1272,549],[1302,549],[1301,557],[1307,557],[1306,578],[1295,580],[1295,589],[1266,587],[1266,568],[1259,568],[1259,555],[1272,555]] },
    { id:'xinyuan-canteen',kind:'facility',x:650.7,y:676.0,w:37.2,d:33.7,h:5.8,
      polygon:[[635.6,656.9],[644.2,656.9],[644.2,666.4],[652.2,666.4],[652.2,674.1],
        [672.8,674.1],[672.8,690.6],[635.6,690.6]] },
    { id: 'north-gate', kind: 'facility', x: 833, y: 276, w: 26, d: 24, h: 4.3, angle: 23, shape: 'gate' },
    // Four parallel, low rooflines on the west bank in the satellite image.
    { kind: 'housing', x: 731.5, y: 272.2, w: 20.2, d: 7.3, h: 8.9, angle: -2.5, lakeRoof: 0 },
    { kind: 'housing', x: 736.0, y: 282.3, w: 28.9, d: 7.9, h: 9.1, angle: 3.2, lakeRoof: 1 },
    { kind: 'housing', x: 733.8, y: 293.2, w: 26.6, d: 7.4, h: 9.0, angle: 1.8, lakeRoof: 2 },
    { kind: 'housing', x: 734.7, y: 305.2, w: 31.2, d: 7.4, h: 8.7, angle: 4.2, lakeRoof: 3 },
    { id: 'south-gate', kind: 'facility', x: southGate[0], y: southGate[1], w: 25, d: 16, h: 2.24, angle: 19, shape: 'gate' },
  ];

  function blocks(kind, rows) {
    for (const [x, y, w, d, h, angle = 0] of rows) buildings.push({ kind, x, y, w, d, h, angle });
  }

  blocks('academic', [
    [580,371,31,12,10,4],[659,404,31,11,10],
    [855,289,21,24,14,23],[888,276,22,12,13,28],[917,285,29,13,12,25],[951,295,26,13,12,24],
    [865,327,21,9,8],[917,317,34,9,11],[904,351,19,11,11],[908,370,32,8,11],[881,393,45,8,13],
    [976,315,17,15,9],[990,344,23,23,10,-28],
    [985,488,31,11,10],[1036,488,28,10,10],[1007,514,31,12,10],
    [958,585,21,10,11],[1044,584,21,14,12],[964,566,21,13,12],
    [949,627,32,12,10],[974,642,21,13,10],[940,666,49,13,12],[901,661,14,18,11],
    [901,692,36,13,11],[942,692,36,13,13],[914,715,49,13,12],[897,735,47,14,11],
    [975,721,20,26,11,3],[991,747,17,33,10],[1070,635,36,15,12],[1139,624,30,16,10,18],
    [1163,646,31,13,12,15],[1064,656,27,19,11],[1042,669,31,7,10],
  ]);

  blocks('facility', [
    [840,411,34,8,10],[887,416,37,8,10],[920,434,31,7,10],[958,420,31,7,10],
    [597,513,23,26,9,-12],[631,472,15,16,8,-25],[678,444,17,14,7,32],
    [872,894,44,31,11],
    [713,1076,18,29,8,17],[793,994,46,22,10],[791,1010,34,9,10],
  ]);

  blocks('housing', [
    // Low and mid-rise blocks framing the two shores on the north gate plan.
    [687,270,29,11,10,-2],
    [755,220,26,11,11,24],[789,240,27,12,11,-66],[728,216,22,8,10,24],
    [684,181,19,11,9,23],[700,194,21,11,10,23],[766,228,18,10,10,24],
    // 西苑、欣苑及大学路南段。
    [590,428,39,11,11,-3],[584,449,44,10,10,-7],[664,564,30,11,12,27],[683,578,25,9,12,25],
    [709,578,31,8,11],[714,590,33,8,12],[714,601,31,7,12],
    [678,970,27,16,15,20],[669,1008,28,17,16,22],[660,1049,24,15,15,20],
    [650,1069,28,16,13,18],[730,974,25,13,14,17],[725,995,26,12,14,17],[718,1018,25,13,14,18],
    [714,1042,25,12,14,18],[708,1093,28,14,13,18],[700,1117,30,13,13,17],
    [691,1141,30,13,13,18],[681,1162,27,12,13,18],
    // 云锦、云祥片区与东苑。
    [1149,165,34,7,10],[1190,165,32,7,10],[1227,165,29,7,10],[1263,165,27,7,10],
    [1171,186,48,7,10],[1217,185,32,7,10],[1253,185,34,7,10],[1275,204,12,7,10],
    [1165,205,45,7,10],[1220,205,39,7,10],[1255,205,25,7,10],[1266,224,25,7,10],
    [1159,226,46,8,11],[1209,226,36,7,10],[1243,225,26,7,10],[1274,247,10,9,9],
    [1182,248,46,8,11],[1231,248,37,8,11],[1179,268,41,8,11],[1237,267,38,8,11],
    [1046,310,30,8,11,-29],[1065,324,39,9,11,-26],[1089,342,40,9,12,-26],
    [1105,358,41,9,12,-25],[1129,367,44,10,12,-25],[1128,385,39,9,11,-25],
    [1068,395,31,9,12,-19],[1081,415,30,8,12,-16],[1067,429,29,8,11,-8],
    [1125,423,38,9,11,11],[1167,435,40,8,11,4],[1203,427,24,8,11,-12],
    [1129,452,36,8,10,6],[1175,456,44,9,11,7],[1220,450,25,7,10,-10],
    [1313,506,28,10,12],[1327,528,30,10,12],[1331,548,26,10,11],[1328,569,26,10,12],
    [1332,590,26,10,11],[1271,627,23,10,11],[1271,647,23,9,11],[1229,634,24,11,12],
    [1245,603,24,9,11],[1203,612,27,9,11],[1318,618,25,9,11],[1321,640,24,10,11],
    [1323,661,23,10,11],[1318,684,24,10,11],[1312,705,24,9,11],
    // 沁苑。
    [929,870,29,10,12],[974,870,28,10,12],[1007,871,26,9,11],
    [929,891,29,10,12],[973,890,30,10,12],[1008,892,27,10,11],
    [928,911,29,10,12],[973,911,29,10,12],[1007,910,27,10,11],
    [894,935,32,9,11],[936,933,31,10,11],[898,957,29,9,11],[937,956,33,10,11],[968,955,25,9,11],
  ]);
  // The two rows of apartment blocks beside the paved Xinyuan courtyard.
  for(const [id,x,y,w,d] of [
    ['xinyuan-eight',611.8,657.1,26.6,10.8],['xinyuan-west-two',609.8,677.9,27.7,10.9],
    ['xinyuan-west-three',609.4,698.4,27.8,10.8],['xinyuan-west-four',609.5,718.7,28.1,10.9],
    ['xinyuan-court-dorm',655.2,712.9,27.7,10.8],['xinyuan-east-two',654.2,732.8,26.8,11.1],
    ['xinyuan-east-three',649.5,753.6,28.4,10.9],['xinyuan-east-four',648.8,774.6,28,10.9],
  ]) buildings.push({id,kind:'housing',x,y,w,d,h:11.55});

  // Offset from University Road and distance south in the library-centred plan grid.
  const musicBranchStations=[[4.70,273.45],[11,276.02],[21,279.56],[33,282.84],[47,285.32],
    [62,286.35],[86,286.77],[104,285.70],[123,280.72],[143,267.40],[154,254.00],
    [162,241.00],[169.5,227.90],[179,210.00],[187,193.00]];
  const yunshenUpper=[[946.3,738.4],[951.5,724.1],[958.8,708.4],[965.7,693.5],[972.5,680.0],
    [980.0,668.0],[989.5,657.0],[998.8,647.1],[1008.8,638.3],[1020.4,629.5],[1033.5,620.4],
    [1047.6,612.4],[1058.6,606.4]];

  const gate=buildings.find(item=>item.id==="north-gate");
  const bearing=Math.PI-gate.angle*Math.PI/180,cs=Math.cos(bearing),sn=Math.sin(bearing),stoneOffset=6.9;
  const northPlan=(x,z)=>[gate.x+cs*x+sn*(z+stoneOffset),gate.y-sn*x+cs*(z+stoneOffset)];
  const northLocal=(x,y)=>[cs*(x-gate.x)-sn*(y-gate.y),sn*(x-gate.x)+cs*(y-gate.y)-stoneOffset];
  // The surveyed centre of Yunlin Road meets the previous plan again beyond the north-gate view.
  function yunlinZ(x){
    const t=Math.max(0,Math.min(1,(Math.abs(x)-13)/32));
    return -64.3-.424*(x+.50)+4.02*(1-t*t*(3-2*t));
  }
  const northStreets={bearing,cs,sn,stoneOffset,plan:northPlan,local:northLocal,yunlinZ,huangheWidth:11.36,
    huanghe:[[-125,42],[-67,43.7],[-34,45.3],[-9,46.0],[.60,46.44],[20,47.35],[46,50.5],[75,55.0],[114,60.3]],
    xihu:[[.60,46.44],[.89,65],[.49,85],[.40,105],[.62,127],[-.38,151],[-.76,174]],
  };
  const northJunction=northPlan(.60,46.44);
  const roads = [
    // 城区道路形成校园外围，大学路沿求索溪穿过校内。
    { id:'huanghe-road',kind:'major',width:16,points:[[480,179],[551,156],[608,140],[657,151],
      ...northStreets.huanghe.slice().reverse().map(p=>northPlan(...p)),[992,283],[1032,274],[1064,253],[1089,219],[1124,169],[1161,111]] },
    { id:'xihu-road',kind:'major',width:19.56,points:northStreets.xihu.map(p=>northPlan(...p)) },
    { id: 'new-university-road', kind: 'major', width: 12.6, points: [[657,152],[622,195],[574,259],[542,321],[526,369],[528,434],[551,500],[576,546],[597,602],[595,683],[584,739],[604,815],[630,868],[627,943],[618,1038],[618.6,1068],[619.7,1088.5],[624.5,1108.6],[629.8,1129.8],[634.1,1147.8],[638.62,1165.0],[642.9,1183.9],[647.05,1206.2],[649.67,1223.5],[653.02,1237.2],[666.45,1259.8],[671.3,1270]] },
    { id: 'xiling-expressway', kind: 'major', width: 12.2, elevated: 4.25, points: [[495.6,1228.2],[541.9,1229.5],[558.5,1229.1],[578.0,1227.5],[600.7,1223.3],[625.6,1218.1],[675.6,1208.2],[725.7,1198.2],[746.5,1195.9],[761.8,1195.0],[799,1195.8],[854,1197.1],[912,1188.4],[958,1169.3],[1001,1140],[1045,1090],[1089,1018],[1110,985]] },
    { id: 'xiling-north-road', kind: 'major', width: 6.05, points: [[495,1220.7],[523.82,1221.24],[549.48,1221.89],[574.97,1219.65],[596.39,1216.88],[644.23,1207.01],[649.87,1205.38],[696.3,1196.07],[728.59,1190.6],[741.89,1189.4],[772.38,1189.13],[818.52,1189.06],[854,1187],[933,1172],[1000,1142],[1054,1094],[1087,1033],[1121,975],[1164,915],[1234,853],[1293,803],[1337,745],[1358,677],[1387,561],[1418,474],[1442,389],[1444,321],[1440,242],[1438,184],[1431,101]] },
    { id: 'xiling-south-road', kind: 'major', width: 6.05, points: [[495,1237.5],[521.58,1237.22],[560.68,1237.01],[576.47,1236.51],[646.46,1222.02],[652.25,1220.92],[697.33,1211.26],[721.03,1206.64],[744.45,1203.54],[765.98,1202.64],[824.15,1205.17]] },
    { id: 'university-road', kind: 'campus', width: 10, points: [northJunction,northPlan(0,0),northPlan(0,-18),northPlan(-.08,-34),northPlan(-.50,yunlinZ(-.50)),[802,350],[795,371],[787.5,394],[781.5,416],[777,432],[772.8,455],[769.3,474],[766.0,496],[763.1,522],[760.5,554],[759.6,580],[764,617],[761,698],[755,752],[755.5,777],[755,792],[753.8,807],[750.2,823],[744.1,842],[740,853],[724.5,904],[715.8,932],[708,957],[696,993],[684,1027],[672,1063],southGate,[653.25,1124],[650.53,1134.21],[645.64,1150.10],[641.25,1164.21]] },
    { id: 'campus-south-slip', kind:'campus', width: 3.8, points:[[650.49,1121.33],[646.4,1124.47],[640.7,1124.55],[636.58,1123.12],[633.96,1120.03],[628.87,1111.89]] },
    { id: 'xiling-neighborhood-road', kind:'campus', width: 4.0, points:[[647.5,1194.22],[656.87,1188.55],[673.33,1177.35],[680.37,1172.22],[685.03,1167.09],[689.39,1159.37],[699.69,1144.52],[709.36,1138.12],[750.96,1121.9]] },
    { id: 'yunlin-road', kind: 'campus', width: 7.5, points: [[539,328],[604,328],[666,329],[725,330],
      ...[45,33,23,13,-.50,-13,-23,-33,-45].map(x=>northPlan(x,yunlinZ(x))),[872,329],[927,329],[975,347],[1009,369],[1036,390],[1061,411]] },
    { id: 'science-west-lane', kind: 'campus', width: 4.1, points: [[707.15,328.82],[707.25,334.6],[706.8,341.5],
      [707.45,350.1],[709.12,357.0],[710.65,364.15],[712.85,372.4],[715.0,382.1]] },
    { kind: 'campus', width: 7, points: [[547,433],[624,434],[691,436],[772,433],[819,433],[895,431],[918,438],[955,459],[1014,475],[1056,475],[1100,476],[1158,473],[1214,451],[1266,414],[1300,371]] },
    { kind: 'campus', width: 7.1, points: [[568,535],[599,550],[655,553],[709,552],[770,555],[789,555],[833,556]] },
    { id: 'jiuzhang-road', kind: 'campus', width: 7.6, points: [[601,694],[651,697],[711,697],[761,692],[775,692],[800,692],[862,696],[913,697],[953,666],[982,639],[1024,603],[1072,571],[1131,569],[1201,573],[1247,553],[1283,507],[1318,472]] },
    { kind: 'campus', width: 7, points: [[1008,294],[1014,347],[1021,386],[1029,439],[1035,480],[1042,526],[1064,568],[1086,605],[1100,645],[1091,696],[1091,743],[1094,795]] },
    { id: 'music-creek-road', kind: 'campus', width: 4.1, points: yunshenUpper.slice() },
    { id: 'qinyuan-link', kind: 'campus', width: 5, points: [[921.4,829.7],[912,834.6],[906.1,842.8],[907,860],[907.5,884],[907.1,908],[906,921],[896,936],[880,946],[856,960],[833,966],[807,968],[779,968.2],[751,965.3],[727,959.9],[708,957]] },
    { id: 'south-avenue-west-link', kind: 'campus', width: 6.9, points: [[708,957],[691,950],[677,944],[659,938],[640,934],[627.3,932.65]] },
    { kind: 'campus', width: 6, points: [[1077,303],[1123,289],[1163,291],[1209,322],[1238,357],[1244,410],[1218,438],[1179,452],[1121,451],[1056,431]] },
    { kind: 'campus', width: 5.5, points: [[1193,581],[1207,610],[1213,635],[1226,626],[1257,612],[1293,618],[1317,651],[1310,706]] },
    { kind: 'path', width: 4.2, points: [[615,543],[635,579],[652,592],[683,625],[703,654],[691,687]] },
    { kind: 'path', width: 4.4, points: [[829,546],[857,515],[885,510],[912,533],[929,573],[919,620],[884,660],[851,710],[827,743],[797,771],[792,802]] },
    { kind: 'path', width: 4.4, points: [[1003,481],[1002,532],[1001,551],[1001,583],[1002,629],[1003,658]] },
    { kind: 'path', width: 4, points: [[1034,653],[1066,676],[1084,695],[1091,738],[1081,777],[1053,791],[1018,793]] },
    { kind: 'path', width: 4.3, points: [[1181,431],[1200,391],[1212,352],[1234,311],[1266,291],[1309,285],[1353,304],[1366,347],[1353,399],[1327,437]] },
    { kind: 'path', width: 4, points: [[1116,704],[1157,711],[1185,743],[1199,781],[1182,823]] },
    { kind: 'path', width: 4, points: [[631,242],[665,251],[690,244],[714,223],[754,228],[785,254],[805,277],[815,313]] },
    { id: 'humanities-trail', kind:'path', width:2.36, points:humanitiesTrail },
    { id: 'hydro-approach', kind:'path', width:2.46, points:[[707,355.9],[699,359.7],
      [687.5,361.2],[675.2,361.72],[668.98,361.71]] },
  ];

  const libraryOrigin=buildings.find(b=>b.id==='library'),avenue=roads.find(r=>r.id==='university-road').points;
  const branch=roads.find(r=>r.id==='music-creek-road');
  const avenueAt=y=>{
    const i=avenue.findIndex(p=>p[1]>=y),[a,b]=avenue.slice(i-1,i+1);
    return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
  };
  branch.points.unshift(...[[0,271.52],...musicBranchStations].map(([u,z])=>{
    const y=libraryOrigin.y+z;
    return [avenueAt(y)+u,y];
  }));
  musicBranchStations.push(...yunshenUpper.map(([x,y])=>[x-avenueAt(y),y-libraryOrigin.y]));

  // Cross sections on the planning map, from the bend by J to the outlet of 双子湖.
  // Both the overview water polygons and the eye-level towpath use these bank lines.
  const jiuzhangBanks = [
    [646,774.6,782.0],[652,774.7,783.35],[658,774.8,783.65],[664,774.75,782.35],
    [670,774.64,781.72],[676,774.68,780.70],[681,774.72,779.72],[686,774.58,778.49],
    [692,774.10,778.23],[696,773.80,779.45],[699,773.36,785.60],[702,774.12,798.36],
    [706,776.32,800.20],[712,776.81,796.15],[718,775.02,793.76],[725,775.75,794.08],
    [733,774.20,791.52],[740,773.03,785.62],[746,773.63,779.18],[752,774.0,779.30],
    [760,774.6,783.6],[770,774.4,785.3],[784,771.4,777.8],[795,769.5,776.8],[803,768.4,777.1],
    [809,765.8,778.5],[815,765.2,781.5],[819,764.8,785.9],[823,764.6,816.7],
    [826,765.1,826.5],[828,766.6,830.6],[831,768.8,844.4],[834,782.9,844.1],
    [837,794.3,829.4],[838.2,803.4,825.5],[839.1,812.3,815.1],[839.18,813.3,813.5],
  ];
  const bankPolygon = rows => [...rows.map(([y,,e])=>[e,y]), ...[...rows].reverse().map(([y,w])=>[w,y])];
  // The two shores share their western seam with the section at y=809. The
  // bend follows the built shoreline visible in the aerial, including the narrower reach.
  const southBankShore = {
    south: [[765.8,809],[765.0,817],[764.9,824],[769.9,830.6],[777.1,833.1],[786.4,835.5],
      [796.9,837.2],[809.1,837.8],[822.3,837.9],[834.5,837.5],[846.6,836.4],[855.9,834.6],
      [865.2,831.8],[874.2,827.7],[883.1,822.6],[890.9,817.1],[897.8,810.7],
      [904.8,803.4],[911.5,793.6],[917.6,783.1],[924.8,770.0],[932.5,755.7],[935.9,744.6],[937.4,738]],
    north: [[778.5,809],[781.1,812.0],[786.1,816.7],[795,820.4],[804.9,824.5],[814.5,827.1],
      [827.2,827.6],[838.5,827.2],[847.6,825.1],[855.4,822.7],[863.3,818.9],[872.5,813.4],
      [881.3,806.8],[888.4,798.4],[895.3,790.1],[902.4,780.7],[908.9,770.6],[916.9,758.0],
      [925.1,743.5],[930.6,732.6],[935.5,731.5],[937.4,738]],
  };
  const waters = [
    { id: 'wensi-lake', points: [[652,192],[666,199],[675,210],[688,216],[707,218],[719,223],[725,231],[704,231],[678,234],[650,230],[639,222],[641,210],[644,200]] },
    { id: 'north-water', points: [[717,223],[743,234],[762,241],[780,254],[790,275],[795,302],[785,319],[776,314],[766,296],[759,270],[749,253],[717,234]] },
    { id: 'qiusuo-north', points: [[817.5,347.4],[820.5,350],[822.3,355],[820,363],[818.4,372],[820.2,380],[822.1,386],[820.2,395],[816,405],[810,413],[805,421],[800.6,428],[797.5,436],[795.4,448],[792.4,463],[789.4,474],[788.7,490],[788.5,504],[787.4,520],[786.7,528],[782,540],[781.6,549],[783.6,557],[782.3,565],[775.5,565],[776.3,557],[775.8,550],[776.8,540],[777.5,528],[778.4,515],[780.2,503],[781.2,492],[783.2,480],[786.4,468],[790.1,448],[792.6,428],[796.2,420],[798.3,413],[800.1,405],[803.2,394],[805.2,386],[807.2,380],[809.8,372],[812.8,363],[815.2,355]] },
    { id: 'qiusuo-center', points: bankPolygon([[565,775.5,782.3],[582,775.1,781.4],[598,774.4,782.2],[609,774,786],[631,773.9,782.2], ...jiuzhangBanks.slice(0,9)]) },
    { id: 'shuangzi-lake', points: bankPolygon(jiuzhangBanks.filter(([y])=>y>=692 && y<=809)) },
    { id: 'qiusuo-south', points: [...southBankShore.south,...southBankShore.north.slice(0,-1).reverse()] },
    { id: 'qiusuo-east-bend', points: [[930.6,732.6],[940,706],[953,685],[974,668],[985,669],
      [971,690],[963,714],[951,738],[937.4,738],[935.5,731.5]] },
    { id: 'lianxin-lake', points: [[1136,599],[1156,603],[1178,617],[1185,632],[1178,647],[1168,650],[1157,639],[1141,628],[1131,612]] },
    { id: 'lianxin-main', points: [[1194,647],[1213,651],[1237,652],[1251,645],[1265,633],[1278,630],[1287,642],[1295,655],[1291,671],[1278,687],[1267,707],[1243,708],[1222,693],[1205,676],[1190,663]] },
  ];

  const fields = [
    { x: 719, y: 497, w: 47, d: 95, name: '中心体育场', kind: 'track' },
    { x: 663, y: 496, w: 38, d: 58, name: '西苑球场', kind: 'courts' },
    { x: 1106, y: 536, w: 52, d: 89, angle: -13, name: '东苑体育场', kind: 'track' },
    { x: 1160, y: 517, w: 55, d: 62, angle: -13, name: '东苑球场', kind: 'courts' },
    { x: 815.2, y: 907.7, w: 51.1, d: 95.1, name: '沁苑运动场', kind: 'track' },
    { x: 858, y: 987, w: 43, d: 49, name: '沁苑球场', kind: 'courts' },
    { x: 729, y: 646, w: 45, d: 82, name: '西苑篮球场', kind: 'courts' },
  ];

  const plazas = [
    { x: 1001, y: 550, radius: 25 },
    { x: 824, y: 556, radius: 13 },
  ];

  const woods = [
    { x: 634, y: 589, rx: 42, ry: 45, count: 152 },
    { x: 656, y: 622, rx: 30, ry: 38, count: 111 },
    { x: 831, y: 762, rx: 29, ry: 54, count: 140 },
    { x: 866, y: 737, rx: 31, ry: 48, count: 112 },
    { x: 883, y: 658, rx: 28, ry: 41, count: 110 },
    { x: 915, y: 577, rx: 16, ry: 62, count: 107 },
    { x: 943, y: 512, rx: 19, ry: 31, count: 65 },
    { x: 864, y: 787, rx: 39, ry: 23, count: 70 },
    { x: 1156, y: 727, rx: 40, ry: 33, count: 107 },
    { x: 1174, y: 770, rx: 64, ry: 48, count: 265 },
    { x: 1238, y: 744, rx: 59, ry: 31, count: 170 },
    { x: 1240, y: 453, rx: 48, ry: 58, count: 168 },
    { x: 1264, y: 383, rx: 31, ry: 76, count: 140 },
    { x: 1286, y: 311, rx: 42, ry: 48, count: 145 },
    { x: 1332, y: 298, rx: 53, ry: 29, count: 110 },
    { x: 1324, y: 429, rx: 47, ry: 46, count: 115 },
    { x: 786, y: 246, rx: 35, ry: 39, count: 75 },
    { x: 811, y: 298, rx: 10, ry: 40, count: 38 },
    { x: 583, y: 383, rx: 30, ry: 57, count: 65 },
    { x: 802, y: 550, rx: 12, ry: 84, count: 81 },
    { x: 971, y: 436, rx: 42, ry: 26, count: 64 },
    { x: 883, y: 863, rx: 31, ry: 23, count: 55 },
    { x: 744, y: 907, rx: 18, ry: 39, count: 43 },
    { x: 1149, y: 260, rx: 46, ry: 27, count: 65 },
  ];

  const landmarks = [
    { id: 'library', name: '图书馆', category: 'academic', x: 867, y: 557, subtitle: 'Campus Library', description: '图书馆坐落于翠屏山畔、求索溪旁。面向求索广场的两翼与中部玻璃入口，构成校园里辨识度很高的一组立面。' },
    { id: 'xinyuan', name: '欣苑学生公寓', category: 'life', x: 651, y: 698, subtitle: 'Xinyuan Residence', description: '沿九章桥西侧支路进入欣苑，经过食堂与宿舍之间的铺装院场，再沿靠林坡的一列公寓外侧走到 8 号楼。' },
    { id: 'qiusuo', name: '求索溪', category: 'landscape', x: 791, y: 503, subtitle: 'Qiusuo Stream', description: '溪流沿校园主路穿行，串起步道和水边空间。切到俯视，可以顺着水系观察两岸教学区与运动场的关系。' },
    { id: 'hydro', name: '水电楼', category: 'academic', x: hydroCourt[0], y: 373.3, subtitle: 'Hydropower Building', description: '从岩芯正面望向水电楼，四列中央窗和塔冠正对广场。绕过岩芯，沿花池之间的横阶上到院路，再从正门进入一楼门厅。' },
    { id: 'gymnasium', name: '大学生体育馆', short: '体育馆', category: 'sport', x: 837, y: 498, subtitle: 'Indoor Stadium', description: '从求索溪东岸步道经中央玻璃门进入主馆，可在蓝色场地看彩色看台和屋顶采光带。' },
    { id: 'humanities', name: '文科楼群广场', short: '文科楼群', category: 'academic', x: humanitiesCenter[0], y: humanitiesCenter[1], subtitle: 'Social Science Buildings', description: '沿翠屏山步道或从云深路通勤站过街，都能走进圆形广场。沿中轴向北可登上玻璃门厅外的台阶。' },
    { id: 'bio-materials', name: '生材楼', category: 'academic', x: 970, y: 781, subtitle: 'Bio-materials Laboratories', description: '生物制药与材料化工教学实验中心。从云深路穿过石板前场，可看到悬挑的铜色报告厅和玻璃入口。' },
    { id: 'lianxin-lake', name: '莲心湖', category: 'landscape', x: 1247, y: 669, subtitle: 'Lianxin Lake', description: '校园东侧水面，邻近东苑生活区与山地绿带。水湾、步道和错落的建筑组团在俯视图中更清楚。' },
    { id: 'wensi-lake', name: '文思湖', category: 'landscape', x: 672, y: 217, subtitle: 'Wensi Lake', description: '校园北部的水景，与北门西侧的绿地相接。' },
    { id: 'east-stadium', name: '东苑体育场', category: 'sport', x: 1106, y: 536, subtitle: 'East Athletics Field', description: '东苑片区的田径场，跑道、球场和相邻的山地步道在场景中按公开平面图布置。' },
    { id: 'north-gate', name: '北大门', short: '北门', category: 'gate', x: 833, y: 276, subtitle: 'North Gate', description: '大学路北端的“峡尽天开”。走过校名石和两侧门翼，大学路从树冠下向校内延伸，西侧园路通向文思湖。' },
    { id: 'south-gate', name: '南门', category: 'gate', x: southGate[0], y: southGate[1], subtitle: 'South Gate', description: '大学路南段的校门。两座白色圆角门房分列道路两侧，人行通道沿门房旁通过。' },
    { id: 'west-second-gate', name: '西二门', category: 'gate', x: 644, y: 934.5, subtitle: 'West Second Gate', description: '沿求学路南侧步道下坡，可隔着自行车道看到黄黑分隔岛和工程训练中心。绕过门外转角可走到新大学路东侧人行道。' },
    { id: 'xiling-second-road', name: '西陵二路口', category: 'gate', x: xilingCorner[0], y: xilingCorner[1], subtitle: 'Xiling Second Road', description: '沿旧大学路东侧到西陵二路北侧人行道。循坡口走过两段斑马线，从高架桥下到达南侧人行道。' },
  ];

  const bioEntrance=[954.12,796.85];
  const bioApproach=[...branch.points.filter(([,y])=>y>=810),[913.7,802.2],[913.1,809.3],
    [925.2,803.8],[945.0,796.85],bioEntrance];
  const qinyuanLink=roads.find(r=>r.id==='qinyuan-link').points;
  const route = [
    { id: 'north-gate', points: [[833,276]] },
    { id: 'gymnasium', points: [[833,276],northPlan(0,-18),northPlan(-.08,-34),northPlan(-.50,yunlinZ(-.50)),
      [802,350],[795,371],[787.5,394],[781.5,416],[777,432],[819,433],[857,434],[861,475],[852,499]] },
    { id: 'library', points: [[852,499],[846,520],[839,536],[832,556],[845,557]] },
    { id: 'qiusuo', points: [[845,557],[811,556],[773,555],[779,524],[786,510]] },
    { id: 'bio-materials', points: [[786,510],[774,534],[772,556],[764,617],[761,698],[755,752],
      [755.5,777],[755,792],[753.8,807],...bioApproach] },
    { id: 'south-gate', points: [bioEntrance,[949,799],[948.5,815],[938,820],[928,827],...qinyuanLink,
      ...avenue.slice(avenue.findIndex(p=>p[1]===957)+1,avenue.indexOf(southGate)+1)] },
    { id: 'xiling-second-road', points: [southGate,[662,1117],[658.4,1130],[653,1147],[648.7,1163],
      [649.12,1179],[651.2,1188.3],[654.4,1195],[659.9,1199.2],xilingCorner,xilingCrossing,
      [666.48,1222.3],xilingSouth] },
  ];

  window.CAMPUS = {
    northStreets,
    bounds: [440, 100, 1490, 1210],
    boundary: [[654,164],[678,165],[728,190],[775,217],[822,239],[897,270],[951,292],[977,296],[1009,291],[1034,281],[1058,259],[1088,221],[1129,157],[1200,156],[1289,159],[1308,243],[1427,254],[1422,305],[1405,317],[1384,378],[1390,402],[1378,443],[1385,474],[1369,497],[1364,540],[1349,577],[1347,617],[1331,679],[1318,724],[1295,765],[1264,801],[1224,831],[1185,876],[1164,842],[1120,854],[1075,865],[1036,886],[1025,917],[998,922],[983,944],[992,954],[980,967],[943,979],[911,971],[880,990],[873,1023],[746,1024],[738,1072],[698,1135],[659,1183],[644,1129],[628,1086],[625,1008],[630,943],[631,899],[624,865],[646,844],[662,827],[643,815],[624,806],[608,818],[593,783],[587,745],[590,690],[599,640],[596,588],[581,545],[556,507],[540,475],[524,430],[518,393],[524,347],[544,302],[568,267],[600,223],[627,189]],
    buildings,
    roads,
    waters,
    jiuzhangBanks,
    musicBranchStations,
    southBankShore,
    bioEntrance,
    southGate,
    hydroCourt,
    humanitiesCenter,
    humanitiesTrail,
    xilingCorner,
    xilingCrossing,
    xilingSouth,
    fields,
    plazas,
    woods,
    landmarks,
    route,
  };
})();
