const { pool } = require('../config/database');
const projetoService = require('../services/projetoServices');
//CADASTRAR PROJETO
exports.cadastrarProjeto = async (req, res) => {
    const { nome, objetivo, prazo, custo_previsto, id_responsavel, id_secretaria } = req.body;
    const status = 'Em Planejamento'; // Status inicial
    const status_aprovacao = 'Pendente Aprovação'; // Aprovação inicial

    try {
        const result = await pool.query(
            `INSERT INTO projeto (nome, objetivo, prazo, status, custo_previsto, id_responsavel, id_secretaria, status_aprovacao)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
            [nome, objetivo, prazo, status, custo_previsto, id_responsavel, id_secretaria, status_aprovacao]
        );
        res.status(201).json({ message: "Projeto cadastrado com sucesso!", projeto: result.rows[0] });
    } catch (error) {
        console.error('Erro ao cadastrar projeto:', error);
        res.status(500).json({ error: 'Erro ao cadastrar projeto.' });
    }
};

//LISTAR POR ID 
exports.getProjetoById = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query(`
            SELECT 
                p.*, 
                s.nome AS nome_secretaria, 
                u.nome AS nome_responsavel
            FROM projeto p
            JOIN secretaria s ON p.id_secretaria = s.id_sec
            JOIN usuario u ON p.id_responsavel = u.id_user
            WHERE p.id_projeto = $1
        `, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Projeto não encontrado.' });
        }
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Erro ao buscar projeto:', error);
        res.status(500).json({ error: 'Erro interno do servidor.' });
    }
};

//LISTAR TODOS
exports.listProjetos = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                p.id_projeto, p.nome, p.objetivo, p.prazo, p.status, p.custo_previsto, 
                p.status_aprovacao, 
                u.nome as responsavel_nome, 
                s.sigla as secretaria_sigla
            FROM projeto p
            JOIN usuario u ON p.id_responsavel = u.id_user
            JOIN secretaria s ON p.id_secretaria = s.id_sec
            ORDER BY p.prazo DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Erro ao listar projetos:', error);
        res.status(500).json({ error: 'Erro interno do servidor.' });
    }
};

//ATUALIZAR PROJETO
exports.atualizarProjeto = async (req, res) => {
    const { id } = req.params;
    const { nome, objetivo, prazo, status, custo_previsto, id_responsavel, id_secretaria, status_aprovacao } = req.body;
    try {
        const result = await pool.query(
            `UPDATE projeto 
             SET nome = $1, objetivo = $2, prazo = $3, status = $4, 
                 custo_previsto = $5, id_responsavel = $6, id_secretaria = $7, 
                 status_aprovacao = $8
             WHERE id_projeto = $9 RETURNING *`,
            [nome, objetivo, prazo, status, custo_previsto, id_responsavel, id_secretaria, status_aprovacao, id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Projeto não encontrado para atualização.' });
        }
        res.status(200).json({ message: 'Projeto atualizado com sucesso!', projeto: result.rows[0] });
    } catch (error) {
        console.error('Erro ao atualizar projeto:', error);
        res.status(500).json({ error: 'Erro interno do servidor.' });
    }
};

//DELETAR PROJETO
exports.deletarProjeto = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('DELETE FROM projeto WHERE id_projeto = $1 RETURNING id_projeto', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Projeto não encontrado para exclusão.' });
        }
        res.status(200).json({ message: 'Projeto deletado com sucesso!', id: result.rows[0].id_projeto });
    } catch (error) {
        console.error('Erro ao deletar projeto:', error);
        if (error.code === '23503') { 
            return res.status(409).json({ error: 'Não é possível deletar este projeto, pois ele está vinculado a andamentos, decisões, parcerias ou indicadores.' });
        }
        res.status(500).json({ error: 'Erro interno do servidor.' });
    }
};



exports.registrarDecisaoPrefeita = async (req, res) => {
    const { id } = req.params; 
    const { tipo_decisao, observacoes, id_gestor } = req.body; 
    const idProjetoInt = parseInt(id); 

    const statusExecucao = (tipo_decisao === 'Aprovado') ? 'Em Execução' : 'Concluído';
   
    const idGestorInt = parseInt(id_gestor); 

    
    if (isNaN(idProjetoInt) || isNaN(idGestorInt)) {
        return res.status(400).json({ error: 'ID do Projeto ou do Gestor inválido.' });
    }

    try {
        const projetoAtualizado = await projetoService.registrarDecisao(
            idProjetoInt,
            tipo_decisao,
            statusExecucao, 
            observacoes,
            idGestorInt
        );
        res.status(200).json({ 
            message: `Projeto ${tipo_decisao.toLowerCase()} !`, 
            projeto: projetoAtualizado 
        });
    } catch (error) {
        console.error('Erro ao registrar decisão da Prefeita:', error);
        res.status(500).json({ error: error.message || 'Erro interno do servidor ao registrar decisão.' });
    }
};