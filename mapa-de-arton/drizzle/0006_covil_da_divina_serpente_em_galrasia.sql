-- O Covil da Serpente (campanha principal) foi reposicionado sobre a
-- área "O covil da Divina Serpente" impressa no mapa, em Galrasia
-- (x132, y730). Move o alfinete da campanha já fincado — e qualquer
-- alfinete preso a esse lugar — para a nova posição. Posição da
-- personagem, party, névoa e demais alfinetes não são tocados.
UPDATE pins SET x = 132, y = 730
WHERE board_mission_id = 'campanha-covil-da-serpente'
   OR place_id = 'covil-da-serpente';
