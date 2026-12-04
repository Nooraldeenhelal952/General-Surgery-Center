package com.general.surgerycenter.accountant.service;

import com.general.surgerycenter.accountant.dto.AccountantDashboardDTO;

import java.time.LocalDate;

public interface AccountantDashboardService {

    AccountantDashboardDTO getDashboard(LocalDate from, LocalDate to);
}